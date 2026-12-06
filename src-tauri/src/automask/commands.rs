//! Tauri commands of the automask module.

use std::sync::Arc;

use serde::{Deserialize, Serialize};
use tauri::State;

use super::AutomaskState;
use super::decoded::Point;
use super::frames::{Plan, read_frames};
use super::model::{Device, Quality, cores, gpu_reason};
use super::outline::{Outline, outline};
use super::pick::{blocking, pick};
use crate::error::{AppError, AppResult};
use crate::media::MediaRegistry;
use crate::media::proxy::{ffprobe, find_tools};
use crate::media::registry::{MediaKind, kind_of};

/// What auto masks can run on here.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceInfo {
    /// Whether the GPU can be tried.
    gpu: bool,
    /// Why it can't, shown next to the disabled choice.
    gpu_reason: Option<String>,
    /// CPU threads.
    cores: u32,
}

/// A click, in 0..1 of the source picture: on the object (`include`) or off it.
#[derive(Deserialize)]
pub struct PointIn {
    x: f32,
    y: f32,
    include: bool,
}

/// A box around the object, in 0..1 of the source picture.
#[derive(Deserialize)]
pub struct BoxIn {
    x: f32,
    y: f32,
    width: f32,
    height: f32,
}

/// One frame's mask: 8-bit gray PNG (base64, no data-URL prefix) at the source's aspect, long
/// side at most 1024, white where the object is; with SAM's object score (logit, 0 or less: not
/// there) and predicted IoU (0..1).
#[derive(Serialize)]
pub struct FrameMask {
    pub width: u32,
    pub height: u32,
    pub png: String,
    pub score: f32,
    pub iou: f32,
}

/// What auto masks can run on.
#[tauri::command]
pub fn automask_device_info(state: State<'_, AutomaskState>) -> DeviceInfo {
    let reason = gpu_reason(state.models.gpu_failed());
    DeviceInfo {
        gpu: reason.is_none(),
        gpu_reason: reason,
        cores: u32::try_from(cores()).unwrap_or(u32::MAX),
    }
}

/// Picks what auto masks run on: `auto` (the GPU where there is one), `gpu` or `cpu`.
#[tauri::command]
pub async fn automask_set_device(device: String, state: State<'_, AutomaskState>) -> AppResult<()> {
    state.models.set_device(Device::parse(&device)?)
}

/// The mask of the frame of a media at `at_us` (source time) for clicks and a box, at `quality`
/// (`faster` or `better`). The frame's embedding is kept, so later clicks on it are quick.
#[tauri::command]
pub async fn automask_frame(
    id: String,
    at_us: u64,
    quality: String,
    points: Vec<PointIn>,
    r#box: Option<BoxIn>,
    state: State<'_, AutomaskState>,
    registry: State<'_, Arc<MediaRegistry>>,
) -> AppResult<FrameMask> {
    let quality = Quality::parse(&quality)?;
    let prompts = prompts(&points, r#box.as_ref())?;
    let (source, generation) = registry
        .original_of(&id)
        .ok_or_else(|| AppError::NotFound(format!("No media {id}")))?;
    // A still has one frame, at any time.
    let at_us = if kind_of(&source) == Some(MediaKind::Image) {
        0
    } else {
        at_us
    };
    let key = (id, generation, at_us, quality);
    pick(state.models.clone(), &state.picks, &source, key, prompts)
        .await?
        .frame_mask()
}

/// SAM's prompts: a box's corners first, then the clicks.
pub(super) fn prompts(points: &[PointIn], r#box: Option<&BoxIn>) -> AppResult<Vec<Point>> {
    let inside = |v: f32| (0.0..=1.0).contains(&v);
    let mut prompts = Vec::with_capacity(points.len() + 2);
    if let Some(b) = r#box {
        // Clamped: a box drawn to the edge may overshoot it by a rounding error.
        let (right, bottom) = ((b.x + b.width).min(1.0), (b.y + b.height).min(1.0));
        let positive = |v: f32| v > 0.0;
        if !inside(b.x) || !inside(b.y) || !positive(b.width) || !positive(b.height) {
            return Err(AppError::InvalidInput(
                "The box must be inside the picture".into(),
            ));
        }
        prompts.push(Point {
            x: b.x,
            y: b.y,
            label: 2.0,
        });
        prompts.push(Point {
            x: right,
            y: bottom,
            label: 3.0,
        });
    }
    for p in points {
        if !inside(p.x) || !inside(p.y) {
            return Err(AppError::InvalidInput(
                "A click must be inside the picture".into(),
            ));
        }
        let label = if p.include { 1.0 } else { 0.0 };
        prompts.push(Point {
            x: p.x,
            y: p.y,
            label,
        });
    }
    if prompts.is_empty() {
        return Err(AppError::InvalidInput(
            "Click the object or draw a box around it".into(),
        ));
    }
    Ok(prompts)
}

/// The outline of the object in each frame of a made matte (`matte`: its derived name, as
/// `automask_make_matte` returned it) for the source range `from_us..to_us` it was made over: the
/// largest piece's edge in 0..1 of the picture, traced from the matte read at 512 px on the long
/// side, with how many pieces and holes the frame has. It follows the matte, so the refine values
/// too.
#[tauri::command]
pub async fn automask_outlines(
    id: String,
    matte: String,
    from_us: u64,
    to_us: u64,
    registry: State<'_, Arc<MediaRegistry>>,
) -> AppResult<Vec<Outline>> {
    let path = registry
        .derived_path_of(&id, &matte)
        .ok_or_else(|| AppError::NotFound(format!("No matte {matte}")))?;
    let tools =
        find_tools().ok_or_else(|| AppError::Unavailable("FFmpeg isn't installed".into()))?;
    let probe = ffprobe(&tools, &path, false)
        .await
        .map_err(AppError::Unavailable)?;
    // A still's matte is one picture with no rate.
    let frame_us = probe
        .fps
        .filter(|fps| *fps > 0.0)
        .map_or(1e6, |fps| 1e6 / fps);
    let (mw, mh) = probe.shown_size();
    let scale = 512.0 / mw.max(mh).max(1) as f64;
    let size = (
        ((mw as f64 * scale).round() as u32).max(2),
        ((mh as f64 * scale).round() as u32).max(2),
    );
    let span = to_us.saturating_sub(from_us);
    let plan = Plan {
        from_us,
        to_us,
        frame_us,
        frames: (span as f64 / frame_us).round() as usize + 1,
    };
    let mut frames = read_frames(&tools, &path, 0, span + frame_us as u64 * 2, size)
        .map_err(AppError::Unavailable)?;
    let mut outlines = Vec::with_capacity(plan.frames);
    while let Some(frame) = frames.next().await {
        let frame = frame.map_err(AppError::Unavailable)?;
        if outlines.len() >= plan.frames {
            break;
        }
        let gray: Vec<u8> = frame.rgb.chunks_exact(3).map(|p| p[0]).collect();
        let at = plan.at(outlines.len());
        let (w, h) = (size.0 as usize, size.1 as usize);
        outlines.push(blocking(move || Ok(outline(&gray, w, h, at))).await?);
    }
    Ok(outlines)
}
