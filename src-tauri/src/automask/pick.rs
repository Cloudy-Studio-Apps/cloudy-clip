//! Picking a frame: its mask from the user's clicks. The frame's embedding is kept, so later
//! clicks on it only run the decoder.

use std::collections::VecDeque;
use std::path::Path;
use std::sync::{Arc, Mutex};

use base64::Engine;

use super::commands::FrameMask;
use super::frames::read_frames;
use super::model::{Models, Quality};
use super::sam::{Embedding, Point};
use crate::error::{AppError, AppResult};
use crate::media::proxy::{ffprobe, find_tools};
use crate::media::registry::{MediaKind, kind_of};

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

/// The mask of one frame of `source` for the prompts (0..1 of the picture).
pub(crate) async fn pick(
    models: Arc<Models>,
    picks: &Picks,
    source: &Path,
    key: FrameKey,
    prompts: Vec<Point>,
) -> AppResult<FrameMask> {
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
    let scale = (MASK_SIDE as f64 / width.max(height) as f64).min(1.0);
    let out = |side: u64| ((side as f64 * scale).round() as u32).max(1);
    let (out_w, out_h) = (out(width), out(height));
    blocking(move || {
        let decoded = models.run(quality, |sam| sam.decode(&embedding, &prompts, None))?;
        let png =
            png(out_w, out_h, &decoded.probability(out_w, out_h)).map_err(AppError::Unavailable)?;
        Ok(FrameMask {
            width: out_w,
            height: out_h,
            png,
            score: decoded.score,
            iou: decoded.iou,
        })
    })
    .await
}

/// Reads the frame at `at_us` and runs the image encoder on it.
async fn embed(
    models: Arc<Models>,
    source: &Path,
    at_us: u64,
    quality: Quality,
) -> AppResult<((u64, u64), Arc<Embedding>)> {
    let tools =
        find_tools().ok_or_else(|| AppError::Unavailable("FFmpeg isn't installed".into()))?;
    let size = ffprobe(&tools, source, false)
        .await
        .map_err(AppError::Unavailable)?
        .shown_size();
    if size.0 == 0 || size.1 == 0 {
        return Err(AppError::InvalidInput("This file has no picture".into()));
    }
    // A still has one frame, at any time.
    let at_us = if kind_of(source) == Some(MediaKind::Image) {
        0
    } else {
        at_us
    };
    let side = quality.side();
    let frame = read_frames(&tools, source, at_us, at_us, (side, side))
        .map_err(AppError::Unavailable)?
        .next()
        .await
        .ok_or_else(|| AppError::NotFound(format!("No frame at {} µs", at_us)))?
        .map_err(AppError::Unavailable)?;
    let embedding = blocking(move || models.run(quality, |sam| sam.embed(&frame))).await?;
    Ok((size, Arc::new(embedding)))
}

/// Runs inference off the async threads.
async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> AppResult<T> + Send + 'static,
) -> AppResult<T> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|e| AppError::Unavailable(e.to_string()))?
}

/// An 8-bit gray picture as a PNG, base64 without a data-URL prefix.
pub(crate) fn png(width: u32, height: u32, gray: &[u8]) -> Result<String, String> {
    let mut bytes = Vec::new();
    let mut encoder = png::Encoder::new(&mut bytes, width, height);
    encoder.set_color(png::ColorType::Grayscale);
    encoder.set_depth(png::BitDepth::Eight);
    let mut writer = encoder.write_header().map_err(|e| e.to_string())?;
    writer.write_image_data(gray).map_err(|e| e.to_string())?;
    writer.finish().map_err(|e| e.to_string())?;
    Ok(base64::engine::general_purpose::STANDARD.encode(bytes))
}

