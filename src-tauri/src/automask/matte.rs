//! Matte files, derived files of a media ([`crate::media::derived`]) that the media server
//! streams: a range's raw results refined into a gray video (luma = alpha) at the source's size,
//! capped at [`MATTE_SIDE`] on the long side, starting at the range's start ([`Matte`]); or one
//! frame's mask as a PNG ([`super::still`]). Both follow the proxy rules: one video stream, no
//! timecode or data tracks, no metadata.

use std::io::{PipeWriter, Write};
use std::path::{Path, PathBuf};

use super::decoded::fit;
use super::frames::{Frames, Plan, half_early, read_frames};
use super::mattes::RefineIn;
use super::raw::{RawFrame, gray_of, raw_path, read_all};
use super::refine::{Plane, clean_up, consistency, edge_detail, reach, to_alpha};
use crate::media::derived::{DerivedKind, quiet, write_whole};
use crate::media::proxy::{Tools, ffprobe};
use crate::media::registry::MediaRegistry;

/// The long side of a matte, at most.
pub(super) const MATTE_SIDE: u64 = 1920;
/// Frames refined at a time (with [`reach`] more on each side for Consistency).
const CHUNK: usize = 32;

/// A range of a media's source time, from the raw results of its segments (in order, adjacent),
/// refined: `automask-<name>.mp4`.
pub(crate) struct Matte {
    pub name: String,
    /// The `masks` folder the raw results are read from.
    pub masks: PathBuf,
    pub segments: Vec<String>,
    pub from_us: u64,
    pub to_us: u64,
    pub refine: RefineIn,
}

impl DerivedKind for Matte {
    fn name(&self) -> String {
        format!("automask-{}.mp4", self.name)
    }

    fn source(&self, registry: &MediaRegistry, id: &str) -> Option<(PathBuf, u64)> {
        registry.original_of(id)
    }

    async fn make(
        &self,
        tools: &Tools,
        source: &Path,
        target: &Path,
        on_progress: &(dyn Fn(f32) + Sync),
    ) -> Result<(), String> {
        let probe = ffprobe(tools, source, false).await?;
        let fps = probe.fps.filter(|fps| *fps > 0.0);
        let frame_us = 1e6 / fps.ok_or("This video has no frame rate")?;
        let plan = Plan {
            from_us: self.from_us,
            to_us: self.to_us,
            frame_us,
            frames: ((self.to_us - self.from_us) as f64 / frame_us).round() as usize + 1,
        };
        let mut paths = Vec::with_capacity(self.segments.len());
        for name in &self.segments {
            paths.push(raw_path(&self.masks, source, name).await?);
        }
        let (Gathered { size, raw, order }, plan) =
            tauri::async_runtime::spawn_blocking(move || {
                gather(&paths, &plan).map(|found| (found, plan))
            })
            .await
            .map_err(|e| e.to_string())??;
        // shortcut: a constant frame rate is assumed (one decoded guide frame per plan frame), upgrade when variable frame rate footage drifts
        let guide = if self.refine.edge > 0 {
            let until = plan.to_us + frame_us as u64;
            Some(read_frames(
                tools,
                source,
                half_early(plan.from_us, frame_us),
                until,
                size,
            )?)
        } else {
            None
        };
        let refine = self.refine;
        let out = even(fit(probe.shown_size(), MATTE_SIDE));
        let video = Some((1e6 / frame_us, plan.to_us - plan.from_us + frame_us as u64));
        let produce =
            move |mut pipe: PipeWriter| produce(&raw, &order, size, refine, guide, &mut pipe);
        encode(tools, target, size, out, video, on_progress, produce).await
    }
}

/// The raw frames of a matte's segments, at their size, and for each frame of the matte, the
/// one nearest it.
struct Gathered {
    size: (u32, u32),
    raw: Vec<RawFrame>,
    order: Vec<usize>,
}

// shortcut: every raw PNG of the range is held in memory (~45 MB/min), upgrade when long ranges are matted to read each chunk's PNGs by offset
fn gather(paths: &[PathBuf], plan: &Plan) -> Result<Gathered, String> {
    let mut size = None;
    let mut raw = Vec::new();
    for path in paths {
        let (found, frames) =
            read_all(path).map_err(|e| format!("Could not read a tracked segment: {e}"))?;
        if size.is_some_and(|size| size != found) {
            return Err("The segments were tracked at different sizes".into());
        }
        size = Some(found);
        raw.extend(frames);
    }
    let size = size.ok_or("A matte needs a tracked segment")?;
    // Neighbouring segments share their clicked frame.
    raw.sort_by_key(|f| f.at_us);
    raw.dedup_by_key(|f| f.at_us);
    let mut order = Vec::with_capacity(plan.frames);
    for k in 0..plan.frames {
        let at = plan.at(k);
        let after = raw.partition_point(|f| f.at_us < at);
        let nearest = [after.saturating_sub(1), after]
            .into_iter()
            .filter(|&i| i < raw.len())
            .min_by_key(|&i| raw[i].at_us.abs_diff(at));
        match nearest {
            Some(i) if raw[i].at_us.abs_diff(at) as f64 <= plan.frame_us / 2.0 => order.push(i),
            _ => return Err(format!("No tracked frame at {at} µs")),
        }
    }
    Ok(Gathered { size, raw, order })
}

/// Refines every frame and sends its alpha to `out`, blocking.
fn produce(
    raw: &[RawFrame],
    order: &[usize],
    size: (u32, u32),
    refine: RefineIn,
    mut guide: Option<Frames>,
    out: &mut impl Write,
) -> Result<(), String> {
    let plane = |k: usize| -> Result<Plane, String> {
        let frame = order
            .get(k)
            .and_then(|&i| raw.get(i))
            .ok_or("A frame is missing")?;
        Ok(Plane::from_gray(
            size.0,
            size.1,
            &gray_of(&frame.png, size)?,
        ))
    };
    let radius = reach(refine.consistency);
    for start in (0..order.len()).step_by(CHUNK) {
        let end = (start + CHUNK).min(order.len());
        let lo = start.saturating_sub(radius);
        let hi = (end + radius).min(order.len());
        let mut planes = (lo..hi).map(plane).collect::<Result<Vec<_>, _>>()?;
        consistency(&mut planes, refine.consistency);
        for plane in planes.iter_mut().skip(start - lo).take(end - start) {
            clean_up(plane, refine.cleanup);
            if let Some(guide) = guide.as_mut() {
                let frame = tauri::async_runtime::block_on(guide.next());
                edge_detail(
                    plane,
                    &frame.ok_or("The video ended before the matte")??,
                    refine.edge,
                );
            }
            out.write_all(&to_alpha(plane))
                .map_err(|e| format!("Could not send the matte to FFmpeg: {e}"))?;
        }
    }
    Ok(())
}

/// Even sides, as `yuv420p` needs.
pub(super) fn even((width, height): (u32, u32)) -> (u32, u32) {
    ((width & !1).max(2), (height & !1).max(2))
}

/// Encodes the gray frames of `size` that `produce` writes (in a blocking thread) into `target`,
/// scaled to `out`: an H.264 video with `video` (its frame rate and length), or else one PNG.
pub(super) async fn encode(
    tools: &Tools,
    target: &Path,
    size: (u32, u32),
    out: (u32, u32),
    video: Option<(f64, u64)>,
    on_progress: &(dyn Fn(f32) + Sync),
    produce: impl FnOnce(PipeWriter) -> Result<(), String> + Send + 'static,
) -> Result<(), String> {
    let (reader, writer) = std::io::pipe().map_err(|e| format!("Could not start FFmpeg: {e}"))?;
    let mut cmd = quiet(tools);
    cmd.args([
        "-f",
        "rawvideo",
        "-pix_fmt",
        "gray",
        "-s",
        &format!("{}x{}", size.0, size.1),
    ]);
    if let Some((fps, _)) = video {
        cmd.args(["-framerate", &format!("{fps}")]);
    }
    cmd.args([
        "-i",
        "pipe:0",
        "-vf",
        &format!("scale={}:{}:flags=bilinear", out.0, out.1),
    ])
    .args(["-an", "-sn", "-dn", "-map_metadata", "-1"]);
    if video.is_some() {
        cmd.args([
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-pix_fmt", "yuv420p",
        ])
        // Tagged limited range (luma 16..235), so every player maps alpha the same way. x264
        // writes the range only with a colour space; the reversed copy keeps both.
        .args([
            "-color_range",
            "tv",
            "-colorspace",
            "bt709",
            "-g",
            "15",
            "-keyint_min",
            "15",
            "-sc_threshold",
            "0",
        ])
        .args(["-write_tmcd", "0", "-movflags", "+faststart", "-f", "mp4"]);
    } else {
        cmd.args([
            "-frames:v",
            "1",
            "-c:v",
            "png",
            "-pix_fmt",
            "gray",
            "-f",
            "image2",
        ]);
    }
    cmd.stdin(reader);
    let producing = tauri::async_runtime::spawn_blocking(move || produce(writer));
    // FFmpeg's end closes the pipe, which ends `produce`; `produce`'s end closes it for FFmpeg.
    let duration_us = video.map(|(_, duration)| duration);
    let written = write_whole(cmd, target, duration_us, on_progress).await;
    let produced = producing
        .await
        .map_err(|e| e.to_string())
        .and_then(|made| made);
    match (written, produced) {
        (written, Ok(())) => written,
        (Ok(()), Err(e)) => {
            // FFmpeg saved what it got before `produce` failed.
            let _ = tokio::fs::remove_file(target).await;
            Err(e)
        }
        (Err(ffmpeg), Err(e)) => Err(format!("{e} ({ffmpeg})")),
    }
}
