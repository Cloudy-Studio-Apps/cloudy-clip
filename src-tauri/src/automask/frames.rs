//! Frames of a file as raw RGB, decoded and resized by FFmpeg in its own process.

use std::path::Path;
use std::process::Stdio;

use tokio::io::{AsyncReadExt, ErrorKind};
use tokio::process::{Child, ChildStdout};

use crate::error::{AppError, AppResult};
use crate::media::proxy::{Probe, Tools, command};

/// One frame, RGB, 3 bytes a pixel, rows top to bottom.
pub(crate) struct Frame {
    pub width: u32,
    pub height: u32,
    pub rgb: Vec<u8>,
}

/// Frames as FFmpeg decodes them, read one at a time. Dropping it stops FFmpeg.
pub(crate) struct Frames {
    child: Child,
    stdout: Option<ChildStdout>,
    width: u32,
    height: u32,
}

/// The frames of `source` from `from_us` to `to_us` (just the one at `from_us` when `to_us` isn't
/// after it), squashed to `size` (width, height) like SAM 2 loads frames.
pub(crate) fn read_frames(
    tools: &Tools,
    source: &Path,
    from_us: u64,
    to_us: u64,
    size: (u32, u32),
) -> Result<Frames, String> {
    let seconds = |us: u64| format!("{:.6}", us as f64 / 1e6);
    let mut ffmpeg = command(&tools.ffmpeg);
    ffmpeg.args(["-v", "error", "-nostdin"]);
    if from_us > 0 {
        ffmpeg.args(["-ss", &seconds(from_us)]);
    }
    ffmpeg.arg("-i").arg(source);
    if to_us > from_us {
        ffmpeg.args(["-t", &seconds(to_us - from_us)]);
    } else {
        ffmpeg.args(["-frames:v", "1"]);
    }
    let (width, height) = size;
    let mut child = ffmpeg
        .args(["-an", "-sn", "-dn", "-vf"])
        .arg(format!("scale={width}:{height}:flags=bicubic"))
        .args(["-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Could not run FFmpeg: {e}"))?;
    let stdout = child.stdout.take();
    Ok(Frames {
        child,
        stdout,
        width,
        height,
    })
}

impl Frames {
    /// The next frame, `None` after the last one, or what went wrong.
    pub(crate) async fn next(&mut self) -> Option<Result<Frame, String>> {
        let stdout = self.stdout.as_mut()?;
        let mut rgb = vec![0u8; self.width as usize * self.height as usize * 3];
        match stdout.read_exact(&mut rgb).await {
            Ok(_) => Some(Ok(Frame {
                width: self.width,
                height: self.height,
                rgb,
            })),
            Err(e) if e.kind() == ErrorKind::UnexpectedEof => {
                self.stdout = None;
                match self.child.wait().await {
                    Ok(status) if status.success() => None,
                    _ => {
                        let mut errors = String::new();
                        if let Some(stderr) = self.child.stderr.as_mut() {
                            let _ = stderr.read_to_string(&mut errors).await;
                        }
                        let last = errors.lines().last().unwrap_or("unknown error");
                        Some(Err(format!("FFmpeg could not read the frames: {last}")))
                    }
                }
            }
            Err(e) => {
                self.stdout = None;
                Some(Err(format!("Could not read FFmpeg's frames: {e}")))
            }
        }
    }
}

/// The frames of a segment: frame `k` is the source frame nearest `from_us + k / fps`, the last
/// one is at `to_us`.
pub(crate) struct Plan {
    pub from_us: u64,
    pub to_us: u64,
    pub frame_us: f64,
    pub frames: usize,
}

impl Plan {
    pub(crate) fn at(&self, k: usize) -> u64 {
        if k + 1 >= self.frames {
            self.to_us
        } else {
            self.from_us + (k as f64 * self.frame_us).round() as u64
        }
    }
}

/// `count` frames of `plan` from frame `first`, squashed to `side` square. Seeks half a frame
/// early, so the frame nearest each time comes first however its time was rounded.
pub(crate) async fn read_chunk(
    tools: &Tools,
    source: &Path,
    plan: &Plan,
    first: usize,
    count: usize,
    side: u32,
) -> Result<Vec<Frame>, AppError> {
    let seek = half_early(plan.at(first), plan.frame_us);
    let until = seek + ((count + 1) as f64 * plan.frame_us) as u64;
    let mut frames =
        read_frames(tools, source, seek, until, (side, side)).map_err(AppError::Unavailable)?;
    let mut read = Vec::with_capacity(count);
    while read.len() < count {
        match frames.next().await {
            Some(frame) => read.push(frame.map_err(AppError::Unavailable)?),
            None => return Err(no_frame(plan.at(first + read.len()))),
        }
    }
    Ok(read)
}

/// Half a frame before `at_us`: seeking there, the first frame is the one nearest `at_us`.
pub(crate) fn half_early(at_us: u64, frame_us: f64) -> u64 {
    at_us.saturating_sub((frame_us / 2.0) as u64)
}

/// The frame of `source` (which `probe` describes) nearest `at_us`, squashed to `size`, as
/// tracking reads it.
pub(crate) async fn frame_at(
    tools: &Tools,
    source: &Path,
    probe: &Probe,
    at_us: u64,
    size: (u32, u32),
) -> AppResult<Frame> {
    let frame_us = probe
        .fps
        .filter(|fps| *fps > 0.0)
        .map_or(0.0, |fps| 1e6 / fps);
    let seek = half_early(at_us, frame_us);
    read_frames(tools, source, seek, seek, size)
        .map_err(AppError::Unavailable)?
        .next()
        .await
        .ok_or_else(|| no_frame(at_us))?
        .map_err(AppError::Unavailable)
}

pub(crate) fn no_frame(at_us: u64) -> AppError {
    AppError::NotFound(format!("No frame at {at_us} µs"))
}
