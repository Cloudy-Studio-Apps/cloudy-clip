//! Frames of a file as raw RGB, decoded and resized by FFmpeg in its own process.

use std::path::Path;
use std::process::Stdio;

use tokio::io::{AsyncReadExt, ErrorKind};
use tokio::process::{Child, ChildStdout};

use crate::media::proxy::{Tools, command};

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
