//! Picking a frame: its mask from the user's clicks. The frame's embedding is kept, so later
//! clicks on it only run the decoder.

use std::collections::VecDeque;
use std::path::Path;
use std::sync::{Arc, Mutex};

use base64::Engine;

use super::commands::FrameMask;
use super::decoded::{Point, fit};
use super::frames::frame_at;
use super::model::{Models, Quality};
use super::sam::Embedding;
use crate::error::{AppError, AppResult};
use crate::media::proxy::{ffprobe, find_tools};

/// Embeddings kept per working size (about 5 MB each at 512, 20 MB at 1024).
const KEEP: usize = 4;
/// The long side of a picked frame's mask, at most.
const MASK_SIDE: u64 = 1024;

/// A frame: its media id, registration, time and working size.
pub(crate) type FrameKey = (String, u64, u64, Quality);

struct Picked {
    key: FrameKey,
    /// The picture's size as shown.
    size: (u64, u64),
    embedding: Arc<Embedding>,
}

/// The embeddings of the frames picked last, most recent first.
#[derive(Default)]
pub(crate) struct Picks(Mutex<VecDeque<Picked>>);

impl Picks {
    fn get(&self, key: &FrameKey) -> Option<((u64, u64), Arc<Embedding>)> {
        let mut recent = self.0.lock().ok()?;
        let at = recent.iter().position(|p| &p.key == key)?;
        let picked = recent.remove(at)?;
        let found = (picked.size, picked.embedding.clone());
        recent.push_front(picked);
        Some(found)
    }

    fn put(&self, picked: Picked) {
        let Ok(mut recent) = self.0.lock() else {
            return;
        };
        let quality = picked.key.3;
        recent.push_front(picked);
        if let Some(oldest) = recent
            .iter()
            .enumerate()
            .filter(|(_, p)| p.key.3 == quality)
            .nth(KEEP)
            .map(|(i, _)| i)
        {
            recent.remove(oldest);
        }
    }
}

/// A frame's mask probability as 8-bit gray, with SAM's scores.
pub(crate) struct Mask {
    pub width: u32,
    pub height: u32,
    pub gray: Vec<u8>,
    pub score: f32,
    pub iou: f32,
}

impl Mask {
    /// As the frontend gets it: a PNG.
    pub(crate) fn frame_mask(self) -> AppResult<FrameMask> {
        Ok(FrameMask {
            png: png(self.width, self.height, &self.gray).map_err(AppError::Unavailable)?,
            width: self.width,
            height: self.height,
            score: self.score,
            iou: self.iou,
        })
    }
}

/// The mask of one frame of `source` for the prompts (0..1 of the picture), long side at most
/// 1024.
pub(crate) async fn pick(
    models: Arc<Models>,
    picks: &Picks,
    source: &Path,
    key: FrameKey,
    prompts: Vec<Point>,
) -> AppResult<Mask> {
    let quality = key.3;
    let ((width, height), embedding) = match picks.get(&key) {
        Some(found) => found,
        None => {
            let found = embed(models.clone(), source, key.2, quality).await?;
            picks.put(Picked {
                key,
                size: found.0,
                embedding: found.1.clone(),
            });
            found
        }
    };
    let (out_w, out_h) = fit((width, height), MASK_SIDE);
    blocking(move || {
        let decoded = models.run(quality, |sam| sam.decode(&embedding, &prompts, None))?;
        Ok(Mask {
            width: out_w,
            height: out_h,
            gray: decoded.probability(out_w, out_h),
            score: decoded.score,
            iou: decoded.iou,
        })
    })
    .await
}

/// Reads the frame nearest `at_us` (as tracking does) and runs the image encoder on it.
async fn embed(
    models: Arc<Models>,
    source: &Path,
    at_us: u64,
    quality: Quality,
) -> AppResult<((u64, u64), Arc<Embedding>)> {
    let tools =
        find_tools().ok_or_else(|| AppError::Unavailable("FFmpeg isn't installed".into()))?;
    let probe = ffprobe(&tools, source, false)
        .await
        .map_err(AppError::Unavailable)?;
    let size = probe.shown_size();
    if size.0 == 0 || size.1 == 0 {
        return Err(AppError::InvalidInput("This file has no picture".into()));
    }
    let side = quality.side();
    let frame = frame_at(&tools, source, &probe, at_us, (side, side)).await?;
    let embedding = blocking(move || models.run(quality, |sam| sam.embed(&frame))).await?;
    Ok((size, Arc::new(embedding)))
}

/// Runs inference off the async threads.
pub(crate) async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> AppResult<T> + Send + 'static,
) -> AppResult<T> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|e| AppError::Unavailable(e.to_string()))?
}

/// An 8-bit gray picture as a PNG, base64 without a data-URL prefix.
pub(crate) fn png(width: u32, height: u32, gray: &[u8]) -> Result<String, String> {
    Ok(base64::engine::general_purpose::STANDARD.encode(png_bytes(width, height, gray)?))
}

/// An 8-bit gray picture as a PNG.
pub(crate) fn png_bytes(width: u32, height: u32, gray: &[u8]) -> Result<Vec<u8>, String> {
    let mut bytes = Vec::new();
    let mut encoder = png::Encoder::new(&mut bytes, width, height);
    encoder.set_color(png::ColorType::Grayscale);
    encoder.set_depth(png::BitDepth::Eight);
    let mut writer = encoder.write_header().map_err(|e| e.to_string())?;
    writer.write_image_data(gray).map_err(|e| e.to_string())?;
    writer.finish().map_err(|e| e.to_string())?;
    Ok(bytes)
}
