//! Tauri commands that make matte files from raw results and preview one refined frame.

use std::sync::Arc;

use serde::{Deserialize, Serialize};
use tauri::ipc::Channel;
use tauri::{AppHandle, State};

use super::AutomaskState;
use super::commands::{FrameMask, prompts};
use super::matte::Matte;
use super::model::Quality;
use super::pick::{Mask, pick, png};
use super::raw::{gray_of, raw_path};
use super::segments::{PromptIn, file_name, raw_frame};
use super::still::{Still, refined};
use crate::error::{AppError, AppResult};
use crate::media::MediaRegistry;
use crate::media::derived::DerivedKind;
use crate::media::proxy::{ProxyJobs, find_tools};
use crate::media::registry::{MediaKind, kind_of};
use crate::media::reversed::Reversed;

/// How a mask is refined, each 0..100 (0 is off): Consistency over time, Clean up of specks and
/// holes, Edge detail that follows the picture.
#[derive(Deserialize, Clone, Copy)]
pub struct RefineIn {
    pub(crate) consistency: u8,
    pub(crate) cleanup: u8,
    pub(crate) edge: u8,
}

impl RefineIn {
    fn checked(self) -> AppResult<Self> {
        if [self.consistency, self.cleanup, self.edge]
            .iter()
            .any(|&v| v > 100)
        {
            return Err(AppError::InvalidInput(
                "Refine values go from 0 to 100".into(),
            ));
        }
        Ok(self)
    }
}

/// The derived names a matte is streamed under (`<url>/<id>?derived=<name>`): the matte, and its
/// reversed copy when asked for.
#[derive(Serialize)]
pub struct MatteFiles {
    name: String,
    reversed: Option<String>,
}

/// Makes the matte of a media's range `from_us..to_us` (source times) from the raw results of
/// `segments` (in order, covering the range), refined; a gray video (white is the object) at
/// the source's size (long side at most 1920) whose first frame is at `from_us`, cached as
/// `automask-<name>.mp4`. With `reversed`, also its copy that runs backwards. `on_progress`
/// gets 0..1 over both. Asking again for one that exists returns at once. `name` is the only
/// cache key: it must change with the segments, the range, the refine values and the recipe.
/// Luma is tagged limited range: 16 is transparent, 235 opaque.
#[tauri::command]
#[expect(
    clippy::too_many_arguments,
    reason = "a command takes its arguments and the states it uses"
)]
pub async fn automask_make_matte(
    app: AppHandle,
    id: String,
    name: String,
    segments: Vec<String>,
    from_us: u64,
    to_us: u64,
    refine: RefineIn,
    reversed: bool,
    on_progress: Channel<f32>,
    state: State<'_, AutomaskState>,
    registry: State<'_, Arc<MediaRegistry>>,
    jobs: State<'_, ProxyJobs>,
) -> AppResult<MatteFiles> {
    file_name(&name)?;
    let refine = refine.checked()?;
    if from_us >= to_us || segments.is_empty() {
        return Err(AppError::InvalidInput(
            "A matte needs a range and its segments".into(),
        ));
    }
    let (source, _) = registry
        .original_of(&id)
        .ok_or_else(|| AppError::NotFound(format!("No media {id}")))?;
    if kind_of(&source) == Some(MediaKind::Image) {
        return Err(AppError::InvalidInput(
            "A still image has no matte video".into(),
        ));
    }
    // Resolved once: the matte reads its segments where they were checked.
    let masks = jobs.storage().path("masks");
    for segment in &segments {
        file_name(segment)?;
        let path = raw_path(&masks, &source, segment)
            .await
            .map_err(AppError::Unavailable)?;
        if !path.is_file() {
            return Err(AppError::NotFound(format!(
                "The segment {segment} isn't tracked"
            )));
        }
        state.index.hold(path);
    }
    let matte = Matte {
        name,
        masks,
        segments,
        from_us,
        to_us,
        refine,
    };
    let steps = if reversed { 2.0 } else { 1.0 };
    let channel = &on_progress;
    let report = |step: f32| {
        move |progress: f32| {
            let _ = channel.send((step + progress) / steps);
        }
    };
    jobs.prepare(&app, &registry, &id, &matte, &report(0.0))
        .await
        .map_err(AppError::Unavailable)?;
    let name = matte.name();
    if !reversed {
        return Ok(MatteFiles {
            name,
            reversed: None,
        });
    }
    let backwards = Reversed {
        full: false,
        of: Some(name.clone()),
    };
    jobs.prepare(&app, &registry, &id, &backwards, &report(1.0))
        .await
        .map_err(AppError::Unavailable)?;
    Ok(MatteFiles {
        name,
        reversed: Some(backwards.name()),
    })
}

/// Makes the mask of one frame (a still image's, or a video's at `prompt.atUs`) for the prompt's
/// clicks, refined (Consistency off), as a gray PNG (white is the object) at the source's size
/// (long side at most 1920), cached as `automask-<name>.png`. Returns that derived name.
#[tauri::command]
#[expect(
    clippy::too_many_arguments,
    reason = "a command takes its arguments and the states it uses"
)]
pub async fn automask_make_still(
    app: AppHandle,
    id: String,
    name: String,
    prompt: PromptIn,
    quality: String,
    refine: RefineIn,
    state: State<'_, AutomaskState>,
    registry: State<'_, Arc<MediaRegistry>>,
    jobs: State<'_, ProxyJobs>,
) -> AppResult<String> {
    file_name(&name)?;
    let quality = Quality::parse(&quality)?;
    let refine = refine.checked()?;
    let prompts = prompts(&prompt.points, prompt.r#box.as_ref())?;
    let (source, generation) = registry
        .original_of(&id)
        .ok_or_else(|| AppError::NotFound(format!("No media {id}")))?;
    let image = kind_of(&source) == Some(MediaKind::Image);
    let at_us = if image { 0 } else { prompt.at_us };
    let still = Still {
        name,
        models: state.models.clone(),
        picks: &state.picks,
        key: (id.clone(), generation, at_us, quality),
        prompts,
        refine,
    };
    jobs.prepare(&app, &registry, &id, &still, &|_| {})
        .await
        .map_err(AppError::Unavailable)?;
    Ok(still.name())
}

/// One frame's mask refined with Clean up and Edge detail (Consistency off), for the live preview
/// of the refine values: a tracked segment's frame nearest `at_us`, or with no segment, the
/// frame at `at_us` for the prompt's clicks. Comes as `automask_frame`'s (alpha at the raw size).
#[tauri::command]
#[expect(
    clippy::too_many_arguments,
    reason = "a command takes its arguments and the states it uses"
)]
pub async fn automask_refine_frame(
    id: String,
    segment: Option<String>,
    at_us: u64,
    prompt: Option<PromptIn>,
    quality: String,
    refine: RefineIn,
    state: State<'_, AutomaskState>,
    registry: State<'_, Arc<MediaRegistry>>,
    jobs: State<'_, ProxyJobs>,
) -> AppResult<FrameMask> {
    let refine = refine.checked()?;
    let quality = Quality::parse(&quality)?;
    let (source, generation) = registry
        .original_of(&id)
        .ok_or_else(|| AppError::NotFound(format!("No media {id}")))?;
    let (mask, at_us) = match (segment, prompt) {
        (Some(segment), _) => {
            let (size, frame) = raw_frame(&state, &registry, &jobs, &id, &segment, at_us).await?;
            let mask = Mask {
                width: size.0,
                height: size.1,
                gray: gray_of(&frame.png, size).map_err(AppError::Unavailable)?,
                score: frame.score,
                iou: frame.iou,
            };
            (mask, frame.at_us)
        }
        (None, Some(prompt)) => {
            let image = kind_of(&source) == Some(MediaKind::Image);
            let at_us = if image { 0 } else { at_us };
            let prompts = prompts(&prompt.points, prompt.r#box.as_ref())?;
            let key = (id, generation, at_us, quality);
            (
                pick(state.models.clone(), &state.picks, &source, key, prompts).await?,
                at_us,
            )
        }
        (None, None) => {
            return Err(AppError::InvalidInput(
                "A refined frame needs a segment or clicks".into(),
            ));
        }
    };
    let tools =
        find_tools().ok_or_else(|| AppError::Unavailable("FFmpeg isn't installed".into()))?;
    let (width, height, score, iou) = (mask.width, mask.height, mask.score, mask.iou);
    let alpha = refined(&tools, &source, mask, at_us, refine).await?;
    Ok(FrameMask {
        width,
        height,
        png: png(width, height, &alpha).map_err(AppError::Unavailable)?,
        score,
        iou,
    })
}
