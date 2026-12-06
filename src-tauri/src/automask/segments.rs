//! Tauri commands that track segments and read their raw results.

use std::sync::Arc;

use base64::Engine;
use serde::{Deserialize, Serialize};
use tauri::ipc::Channel;
use tauri::{AppHandle, State};

use super::AutomaskState;
use super::commands::{BoxIn, FrameMask, PointIn, prompts};
use super::model::Quality;
use super::pick::blocking;
use super::raw::{RawFrame, raw_path, read_scores};
use super::track::{Segment, track};
use crate::error::{AppError, AppResult};
use crate::media::MediaRegistry;
use crate::media::proxy::{ProxyJobs, check_room};
use crate::media::registry::{MediaKind, kind_of};
use crate::storage::Place;

/// A clicked frame: its source time, clicks and box (as for `automask_frame`).
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PromptIn {
    pub(super) at_us: u64,
    #[serde(default)]
    pub(super) points: Vec<PointIn>,
    pub(super) r#box: Option<BoxIn>,
}

/// A segment to track, named by what decides it (it names its raw file: letters, digits, `-`
/// and `_`). `start` is a click at `from_us`, `end` one at `to_us`; at least one is given.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SegmentIn {
    name: String,
    from_us: u64,
    to_us: u64,
    start: Option<PromptIn>,
    end: Option<PromptIn>,
}

/// One tracked frame, sent live: its source time, its mask as an 8-bit gray PNG (base64, long
/// side at most 256), SAM's scores, and how much of the segment is done (0..1).
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackEvent {
    pub at_us: u64,
    pub png: String,
    pub score: f32,
    pub iou: f32,
    pub progress: f32,
}

/// A tracked frame's scores: SAM's object score (logit) and predicted IoU, and the part of the
/// picture its mask covers (0..1).
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FrameScore {
    pub at_us: u64,
    pub score: f32,
    pub iou: f32,
    pub area: f32,
}

/// Tracks a segment of a media (source times) at `quality`, one segment at a time, sending each
/// frame to `on_frame` and keeping the results. Resolves when the segment is done (at once when
/// it was done before), or fails with "Cancelled" after `automask_cancel`.
#[tauri::command]
#[expect(
    clippy::too_many_arguments,
    reason = "a command takes its arguments and the states it uses"
)]
pub async fn automask_track(
    app: AppHandle,
    id: String,
    segment: SegmentIn,
    quality: String,
    on_frame: Channel<TrackEvent>,
    state: State<'_, AutomaskState>,
    registry: State<'_, Arc<MediaRegistry>>,
    jobs: State<'_, ProxyJobs>,
) -> AppResult<()> {
    let quality = Quality::parse(&quality)?;
    let (source, _) = registry
        .original_of(&id)
        .ok_or_else(|| AppError::NotFound(format!("No media {id}")))?;
    if kind_of(&source) == Some(MediaKind::Image) {
        return Err(AppError::InvalidInput("A still image isn't tracked".into()));
    }
    let segment = segment_of(segment)?;
    let models = state.models.clone();
    let send = move |event| {
        let _ = on_frame.send(event);
    };
    let masks = jobs.storage().path("masks");
    let raw = raw_path(&masks, &source, &segment.name)
        .await
        .map_err(AppError::Unavailable)?;
    if !tokio::fs::try_exists(&raw).await.unwrap_or(false) {
        check_room(jobs.storage(), &app, Place::Cache).await;
    }
    track(models, &state.queue, &masks, source, segment, quality, send).await?;
    // Tracked now or before: a generic Clear must not take it while the mask still needs it.
    state.index.hold(raw);
    Ok(())
}

/// Stops tracking the segment `name`; nothing when it isn't queued or running.
#[tauri::command]
pub fn automask_cancel(name: String, state: State<'_, AutomaskState>) {
    state.queue.cancel(&name);
}

/// The scores of every frame of the segments tracked so far, in source time order; segments not
/// tracked yet are skipped.
#[tauri::command]
pub async fn automask_scores(
    id: String,
    segments: Vec<String>,
    registry: State<'_, Arc<MediaRegistry>>,
    jobs: State<'_, ProxyJobs>,
) -> AppResult<Vec<FrameScore>> {
    let (source, _) = registry
        .original_of(&id)
        .ok_or_else(|| AppError::NotFound(format!("No media {id}")))?;
    let mut paths = Vec::with_capacity(segments.len());
    for name in &segments {
        file_name(name)?;
        let path = raw_path(&jobs.storage().path("masks"), &source, name).await;
        paths.push(path.map_err(AppError::Unavailable)?);
    }
    blocking(move || {
        let mut scores = Vec::new();
        for path in paths.iter().filter(|path| path.is_file()) {
            scores.extend(read_scores(path)?);
        }
        // Neighbouring segments share their clicked frame.
        scores.sort_by_key(|s| s.at_us);
        scores.dedup_by_key(|s| s.at_us);
        Ok(scores)
    })
    .await
}

/// The tracked mask of a segment's frame nearest `at_us`, as `automask_frame` gives one.
#[tauri::command]
pub async fn automask_raw_frame(
    id: String,
    segment: String,
    at_us: u64,
    state: State<'_, AutomaskState>,
    registry: State<'_, Arc<MediaRegistry>>,
    jobs: State<'_, ProxyJobs>,
) -> AppResult<FrameMask> {
    let ((width, height), frame) =
        raw_frame(&state, &registry, &jobs, &id, &segment, at_us).await?;
    Ok(FrameMask {
        width,
        height,
        png: base64::engine::general_purpose::STANDARD.encode(frame.png),
        score: frame.score,
        iou: frame.iou,
    })
}

/// A tracked segment's frame nearest `at_us`, with the raw picture size.
pub(super) async fn raw_frame(
    state: &AutomaskState,
    registry: &MediaRegistry,
    jobs: &ProxyJobs,
    id: &str,
    segment: &str,
    at_us: u64,
) -> AppResult<((u32, u32), RawFrame)> {
    file_name(segment)?;
    let (source, _) = registry
        .original_of(id)
        .ok_or_else(|| AppError::NotFound(format!("No media {id}")))?;
    let path = raw_path(&jobs.storage().path("masks"), &source, segment)
        .await
        .map_err(AppError::Unavailable)?;
    if !path.is_file() {
        return Err(AppError::NotFound(format!(
            "The segment {segment} isn't tracked"
        )));
    }
    let index = state.index.clone();
    let found = blocking(move || Ok(index.frame(&path, at_us)?)).await?;
    found.ok_or_else(|| AppError::NotFound(format!("The segment {segment} has no frame")))
}

/// A segment's name names its files.
pub(super) fn file_name(name: &str) -> AppResult<()> {
    let safe = |c: char| c.is_ascii_alphanumeric() || c == '-' || c == '_';
    if name.is_empty() || name.len() > 128 || !name.chars().all(safe) {
        return Err(AppError::InvalidInput(format!(
            "Not a segment name: {name}"
        )));
    }
    Ok(())
}

/// A segment's bounds and clicked ends, checked.
fn segment_of(segment: SegmentIn) -> AppResult<Segment> {
    file_name(&segment.name)?;
    if segment.from_us >= segment.to_us {
        return Err(AppError::InvalidInput(
            "A segment must end after it starts".into(),
        ));
    }
    if segment.start.is_none() && segment.end.is_none() {
        return Err(AppError::InvalidInput(
            "A segment needs a clicked end".into(),
        ));
    }
    let end = |prompt: Option<PromptIn>, at_us: u64| {
        prompt
            .map(|p| {
                if p.at_us != at_us {
                    return Err(AppError::InvalidInput(
                        "A segment's clicks must be on its ends".into(),
                    ));
                }
                prompts(&p.points, p.r#box.as_ref())
            })
            .transpose()
    };
    Ok(Segment {
        start: end(segment.start, segment.from_us)?,
        end: end(segment.end, segment.to_us)?,
        name: segment.name,
        from_us: segment.from_us,
        to_us: segment.to_us,
    })
}
