//! Tracking a segment: SAM follows the object from the segment's clicked ends through every frame
//! between them, keeping each frame's mask in the segment's raw file and sending it live.
//!
//! A segment with a `start` click tracks forwards from it (to the `end` click, which is in the
//! memory from the first frame, when it has one); one with only an `end` click tracks backwards.
//! Frames are read in chunks, by seeking, so tracking backwards holds one chunk, not the segment.

use std::path::{Path, PathBuf};
use std::sync::Arc;

use tokio_util::sync::CancellationToken;

use super::decoded::{Decoded, Point, fit};
use super::frames::{Frame, Plan, no_frame, read_chunk};
use super::memory::{Bank, MemoryEntry};
use super::model::{Models, Quality};
use super::pick::{blocking, png, png_bytes};
use super::queue::{Queue, cancelled};
use super::raw::{RawFrame, RawWriter, raw_path};
use super::sam::{Embedding, Sam};
use super::segments::TrackEvent;
use crate::error::{AppError, AppResult};
use crate::media::proxy::{Tools, ffprobe, find_tools};

/// Frames read per seek (at 1024, 3 MB each).
const CHUNK: usize = 32;
/// The long side of a raw result and of a live mask, at most.
const RAW_SIDE: u64 = 1024;
const LIVE_SIDE: u64 = 256;

/// A segment of a media's source time, with the prompts of its clicked ends.
pub(crate) struct Segment {
    pub name: String,
    pub from_us: u64,
    pub to_us: u64,
    pub start: Option<Vec<Point>>,
    pub end: Option<Vec<Point>>,
}

/// Tracks `segment` of `source` into its raw file, queued behind any other segment, sending each
/// frame to `on_frame`. A segment already tracked sends nothing. Fails with "Cancelled".
pub(crate) async fn track(
    models: Arc<Models>,
    queue: &Queue,
    cache_dir: &Path,
    source: PathBuf,
    segment: Segment,
    quality: Quality,
    on_frame: impl Fn(TrackEvent) + Send + 'static,
) -> AppResult<()> {
    let ticket = queue.enter(&segment.name)?;
    let raw = raw_path(cache_dir, &source, &segment.name)
        .await
        .map_err(AppError::Unavailable)?;
    if tokio::fs::try_exists(&raw).await? {
        return Ok(());
    }
    let _turn = queue.turn(&ticket).await?;
    let tools =
        find_tools().ok_or_else(|| AppError::Unavailable("FFmpeg isn't installed".into()))?;
    let probe = ffprobe(&tools, &source, false)
        .await
        .map_err(AppError::Unavailable)?;
    // shortcut: a constant frame rate is assumed (the average one), upgrade when variable frame rate footage drifts
    let fps = probe
        .fps
        .filter(|fps| *fps > 0.0)
        .ok_or_else(|| AppError::Unavailable("This video has no frame rate".into()))?;
    if probe.duration_us.is_some_and(|d| segment.to_us > d) {
        return Err(AppError::InvalidInput(
            "The segment ends after the video".into(),
        ));
    }
    let frame_us = 1e6 / fps;
    let plan = Plan {
        from_us: segment.from_us,
        to_us: segment.to_us,
        frame_us,
        frames: ((segment.to_us - segment.from_us) as f64 / frame_us).round() as usize + 1,
    };
    if plan.frames < 2 && segment.start.is_some() && segment.end.is_some() {
        return Err(AppError::InvalidInput(
            "A segment's clicked ends must be on different frames".into(),
        ));
    }
    tokio::fs::create_dir_all(cache_dir).await?;
    let token = ticket.token.clone();
    let size = probe.shown_size();
    blocking(move || {
        let job = Job {
            models,
            quality,
            tools,
            source,
            token,
        };
        job.run(&plan, &segment, size, &raw, on_frame)
    })
    .await
}

struct Job {
    models: Arc<Models>,
    quality: Quality,
    tools: Tools,
    source: PathBuf,
    token: CancellationToken,
}

impl Job {
    /// The tracking loop, blocking: the clicked ends first, then every other frame in order.
    fn run(
        &self,
        plan: &Plan,
        segment: &Segment,
        size: (u64, u64),
        raw: &Path,
        on_frame: impl Fn(TrackEvent),
    ) -> AppResult<()> {
        let (raw_size, live_size) = (fit(size, RAW_SIDE), fit(size, LIVE_SIDE));
        let mut writer = RawWriter::create(raw, raw_size.0, raw_size.1)?;
        let last = plan.frames - 1;
        let mut bank = Bank::new(plan.frames, segment.start.is_some());
        let mut done = 0usize;
        let mut keep = |k: usize, decoded: &Decoded| -> AppResult<()> {
            let probability = decoded.probability(raw_size.0, raw_size.1);
            let covered = probability.iter().filter(|&&p| p >= 128).count();
            let frame = RawFrame {
                at_us: plan.at(k),
                score: decoded.score,
                iou: decoded.iou,
                area: covered as f32 / probability.len().max(1) as f32,
                png: png_bytes(raw_size.0, raw_size.1, &probability)
                    .map_err(AppError::Unavailable)?,
            };
            writer.push(&frame)?;
            let live = decoded.probability(live_size.0, live_size.1);
            done += 1;
            on_frame(TrackEvent {
                at_us: frame.at_us,
                png: png(live_size.0, live_size.1, &live).map_err(AppError::Unavailable)?,
                score: decoded.score,
                iou: decoded.iou,
                progress: done as f32 / plan.frames as f32,
            });
            Ok(())
        };
        if segment.end.is_none() {
            // A `to_us` with no frame fails now, not after the whole segment.
            self.read(plan, last, 1)?;
        }
        for (k, prompts) in [(0, &segment.start), (last, &segment.end)] {
            let Some(prompts) = prompts else { continue };
            let frame = self.read(plan, k, 1)?.into_iter().next();
            let frame = frame.ok_or_else(|| no_frame(plan.at(k)))?;
            let (decoded, entry) = self.step(&frame, |sam, embedding| {
                sam.decode(embedding, prompts, None)
            })?;
            bank.click(k as i64, entry);
            keep(k, &decoded)?;
        }
        let order: Vec<usize> = match (&segment.start, &segment.end) {
            (Some(_), Some(_)) => (1..last).collect(),
            (Some(_), None) => (1..=last).collect(),
            _ => (0..last).rev().collect(),
        };
        for chunk in order.chunks(CHUNK) {
            let first = chunk.iter().copied().min().unwrap_or(0);
            let frames = self.read(plan, first, chunk.len())?;
            for &k in chunk {
                let frame = frames.get(k - first).ok_or_else(|| no_frame(plan.at(k)))?;
                let memory = bank.memory(k as i64);
                let (decoded, entry) = self.step(frame, |sam, embedding| {
                    sam.decode(embedding, &[], Some(&memory))
                })?;
                bank.track(k as i64, entry);
                keep(k, &decoded)?;
            }
        }
        writer.finish()?;
        Ok(())
    }

    /// One frame through SAM: encoded, decoded by `decode`, then remembered. Each part takes the
    /// model on its own, so picking a frame meanwhile waits for one part, not a whole frame; a
    /// cancel is checked before each part, so it too waits for one part at most.
    fn step(
        &self,
        frame: &Frame,
        mut decode: impl FnMut(&mut Sam, &Embedding) -> Result<Decoded, String>,
    ) -> AppResult<(Decoded, MemoryEntry)> {
        let embedding = self.part(|sam| sam.embed(frame))?;
        let decoded = self.part(|sam| decode(sam, &embedding))?;
        let entry = self.part(|sam| sam.remember(&embedding, &decoded))?;
        Ok((decoded, entry))
    }

    /// One SAM part, unless the segment was cancelled.
    fn part<T>(&self, work: impl FnMut(&mut Sam) -> Result<T, String>) -> AppResult<T> {
        if self.token.is_cancelled() {
            return Err(cancelled());
        }
        self.models.run(self.quality, work)
    }

    /// `count` frames from frame `first`, unless cancelled first.
    fn read(&self, plan: &Plan, first: usize, count: usize) -> AppResult<Vec<Frame>> {
        let side = self.quality.side();
        let reading = read_chunk(&self.tools, &self.source, plan, first, count, side);
        tauri::async_runtime::block_on(async {
            tokio::select! {
                read = reading => read,
                () = self.token.cancelled() => Err(cancelled()),
            }
        })
    }
}
