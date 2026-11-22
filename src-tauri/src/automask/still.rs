//! One frame's mask as a PNG matte ([`Still`]), and one frame refined without Consistency
//! ([`refined`]), for a still and for the live preview of the refine values.

use std::io::{PipeWriter, Write};
use std::path::{Path, PathBuf};
use std::sync::Arc;

use super::decoded::{Point, fit};
use super::frames::{Frame, frame_at};
use super::matte::{MATTE_SIDE, encode, even};
use super::mattes::RefineIn;
use super::model::Models;
use super::pick::{FrameKey, Mask, Picks, blocking, pick};
use super::refine::{Plane, clean_up, edge_detail, to_alpha};
use crate::error::{AppError, AppResult};
use crate::media::derived::DerivedKind;
use crate::media::proxy::{Tools, ffprobe};
use crate::media::registry::MediaRegistry;

/// One frame's mask for the prompts, refined (Consistency off): `automask-<name>.png`.
pub(crate) struct Still<'a> {
    pub name: String,
    pub models: Arc<Models>,
    pub picks: &'a Picks,
    pub key: FrameKey,
    pub prompts: Vec<Point>,
    pub refine: RefineIn,
}

impl DerivedKind for Still<'_> {
    fn name(&self) -> String {
        format!("automask-{}.png", self.name)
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
        let failed = |e: AppError| e.to_string();
        let models = self.models.clone();
        let mask = pick(
            models,
            self.picks,
            source,
            self.key.clone(),
            self.prompts.clone(),
        );
        let mask = mask.await.map_err(failed)?;
        let probe = ffprobe(tools, source, false).await?;
        let size = (mask.width, mask.height);
        let at_us = self.key.2;
        let alpha = refined(tools, source, mask, at_us, self.refine)
            .await
            .map_err(failed)?;
        let out = even(fit(probe.shown_size(), MATTE_SIDE));
        let produce = move |mut pipe: PipeWriter| {
            pipe.write_all(&alpha)
                .map_err(|e| format!("Could not send the mask to FFmpeg: {e}"))
        };
        encode(tools, target, size, out, None, on_progress, produce).await
    }
}

/// One frame's mask refined with Clean up and Edge detail (the guide read from `source` at
/// `at_us`), as alpha at the mask's size.
pub(crate) async fn refined(
    tools: &Tools,
    source: &Path,
    mask: Mask,
    at_us: u64,
    refine: RefineIn,
) -> AppResult<Vec<u8>> {
    let size = (mask.width, mask.height);
    let guide: Option<Frame> = match refine.edge {
        0 => None,
        _ => {
            let probe = ffprobe(tools, source, false)
                .await
                .map_err(AppError::Unavailable)?;
            Some(frame_at(tools, source, &probe, at_us, size).await?)
        }
    };
    blocking(move || {
        let mut plane = Plane::from_gray(size.0, size.1, &mask.gray);
        clean_up(&mut plane, refine.cleanup);
        if let Some(guide) = &guide {
            edge_detail(&mut plane, guide, refine.edge);
        }
        Ok(to_alpha(&plane))
    })
    .await
}
