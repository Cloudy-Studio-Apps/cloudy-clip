//! SAM 2.1 in four ONNX parts (`tools/automask/sam2.export.py`): the image encoder, the memory
//! attention, the mask decoder and the memory encoder. One `Sam` is one working size; the image
//! encoder and the memory encoder take any size, so both sizes share them ([`Shared`]).

use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use ort::session::Session;

use super::decoded::{Decoded, Point};
use super::frames::Frame;
use super::memory::{Memory, MemoryEntry};
use super::onnx::{first, lock, open, take, view};

/// The channels of SAM's features and of one memory entry.
const FEATURES: usize = 256;
const MEMORY: usize = 64;
/// SAM 2's input normalization (ImageNet).
const MEAN: [f32; 3] = [0.485, 0.456, 0.406];
const STD: [f32; 3] = [0.229, 0.224, 0.225];

/// What the image encoder made of one frame, reused by every click on it.
pub(crate) struct Embedding {
    side: usize,
    /// The decoder's input on a frame with no memory (`vision + no_mem_embed`).
    nomem: Vec<f32>,
    vision: Vec<f32>,
    high_res_0: Vec<f32>,
    high_res_1: Vec<f32>,
}

/// The parts of every working size, on one device.
pub(crate) struct Shared {
    gpu: bool,
    encoder: Mutex<Session>,
    memory: Mutex<Session>,
}

impl Shared {
    pub(crate) fn load(dir: &Path, gpu: bool) -> Result<Self, String> {
        Ok(Self {
            gpu,
            encoder: Mutex::new(open(&dir.join("image_encoder.onnx"), gpu)?),
            memory: Mutex::new(open(&dir.join("memory_encoder.onnx"), gpu)?),
        })
    }

    pub(crate) fn gpu(&self) -> bool {
        self.gpu
    }
}

/// SAM 2.1's sessions at one working size.
pub(crate) struct Sam {
    side: usize,
    dir: PathBuf,
    shared: Arc<Shared>,
    attention: Session,
    plain_attention: bool,
    decoder: Session,
}

impl Sam {
    /// Opens the parts of a working size, beside the `shared` ones. The memory attention is the
    /// fused one, or its plain-ops copy when the provider refuses it.
    pub(crate) fn load(dir: &Path, side: u32, shared: Arc<Shared>) -> Result<Self, String> {
        let (file, gpu) = (|name: &str| dir.join(name), shared.gpu);
        let (attention, plain_attention) =
            match open(&file(&format!("memory_attention.{side}.onnx")), gpu) {
                Ok(session) => (session, false),
                Err(_) => (
                    open(&file(&format!("memory_attention.{side}.plain.onnx")), gpu)?,
                    true,
                ),
            };
        Ok(Self {
            side: side as usize,
            dir: dir.to_path_buf(),
            attention,
            plain_attention,
            decoder: open(&file(&format!("mask_decoder.{side}.onnx")), gpu)?,
            shared,
        })
    }

    pub(crate) fn gpu(&self) -> bool {
        self.shared.gpu
    }

    /// Runs the image encoder on a frame of `side` x `side` RGB (squashed, as SAM 2 loads frames).
    pub(crate) fn embed(&mut self, frame: &Frame) -> Result<Embedding, String> {
        let s = self.side;
        if (frame.width as usize, frame.height as usize) != (s, s) {
            return Err(format!("SAM takes a {s}x{s} frame"));
        }
        let mut image = vec![0.0f32; 3 * s * s];
        for (i, px) in frame.rgb.chunks_exact(3).enumerate() {
            for c in 0..3 {
                image[c * s * s + i] = (f32::from(px[c]) / 255.0 - MEAN[c]) / STD[c];
            }
        }
        let mut encoder = lock(&self.shared.encoder)?;
        let outputs = encoder
            .run(ort::inputs!["image" => view([1, 3, s, s], &image)?])
            .map_err(|e| e.to_string())?;
        Ok(Embedding {
            side: s / 16,
            nomem: take(&outputs, "pix_feat_nomem")?,
            vision: take(&outputs, "vision_feat")?,
            high_res_0: take(&outputs, "high_res_0")?,
            high_res_1: take(&outputs, "high_res_1")?,
        })
    }

    /// The mask for a frame: from its prompts alone (a clicked frame, `memory` `None`), or from
    /// the memory bank (a tracked frame, usually with no prompts).
    pub(crate) fn decode(
        &mut self,
        embedding: &Embedding,
        prompts: &[Point],
        memory: Option<&Memory>,
    ) -> Result<Decoded, String> {
        let f = embedding.side;
        let attended;
        let pix_feat = match memory {
            Some(memory) => {
                attended = self.attend(embedding, memory)?;
                &attended
            }
            None => &embedding.nomem,
        };
        // No prompts: one padding point, as SAM pads a tracked frame.
        let (coords, labels): (Vec<f32>, Vec<f32>) = if prompts.is_empty() {
            (vec![0.0, 0.0], vec![-1.0])
        } else {
            let s = self.side as f32;
            (
                prompts.iter().flat_map(|p| [p.x * s, p.y * s]).collect(),
                prompts.iter().map(|p| p.label).collect(),
            )
        };
        // SAM 2 picks the best of three masks for zero or one point, one mask for more.
        let multimask: f32 = if prompts.len() <= 1 { 1.0 } else { 0.0 };
        let low = 4 * f;
        let no_mask = vec![0.0f32; low * low];
        let outputs = self
            .decoder
            .run(ort::inputs![
                "pix_feat" => view([1, FEATURES, f, f], pix_feat)?,
                "high_res_0" => view([1, 32, 4 * f, 4 * f], &embedding.high_res_0)?,
                "high_res_1" => view([1, 64, 2 * f, 2 * f], &embedding.high_res_1)?,
                "point_coords" => view([1, labels.len(), 2], &coords)?,
                "point_labels" => view([1, labels.len()], &labels)?,
                "mask_input" => view([1, 1, low, low], &no_mask)?,
                "has_mask_input" => view([1], &[0.0f32])?,
                "multimask" => view([1], &[multimask])?,
            ])
            .map_err(|e| e.to_string())?;
        Ok(Decoded {
            side: low,
            logits: take(&outputs, "mask")?,
            score: first(&outputs, "obj_score")?,
            iou: first(&outputs, "iou")?,
            obj_ptr: take(&outputs, "obj_ptr")?,
            from_points: !prompts.is_empty(),
        })
    }

    /// Encodes a decoded frame into its memory entry: binarized for a clicked frame, its
    /// probability for a tracked one.
    pub(crate) fn remember(
        &mut self,
        embedding: &Embedding,
        decoded: &Decoded,
    ) -> Result<MemoryEntry, String> {
        let (f, low) = (embedding.side, decoded.side);
        let mut memory = lock(&self.shared.memory)?;
        let outputs = memory
            .run(ort::inputs![
                "vision_feat" => view([1, FEATURES, f, f], &embedding.vision)?,
                "mask" => view([1, 1, low, low], &decoded.logits)?,
                "obj_score" => view([1, 1], &[decoded.score])?,
                "from_points" => view([1], &[if decoded.from_points { 1.0f32 } else { 0.0 }])?,
            ])
            .map_err(|e| e.to_string())?;
        Ok(MemoryEntry {
            maskmem: take(&outputs, "maskmem")?,
            obj_ptr: decoded.obj_ptr.clone(),
        })
    }

    /// The frame's features conditioned on the memory bank. A provider that fails the fused
    /// attention gets the plain copy, once.
    fn attend(&mut self, embedding: &Embedding, memory: &Memory) -> Result<Vec<f32>, String> {
        match self.attend_with(embedding, memory) {
            Err(error) if !self.plain_attention => {
                eprintln!("[automask] fused memory attention failed, using plain ops: {error}");
                let file = self
                    .dir
                    .join(format!("memory_attention.{}.plain.onnx", self.side));
                self.attention = open(&file, self.shared.gpu)?;
                self.plain_attention = true;
                self.attend_with(embedding, memory)
            }
            result => result,
        }
    }

    fn attend_with(&mut self, embedding: &Embedding, memory: &Memory) -> Result<Vec<f32>, String> {
        let f = embedding.side;
        let (n, m) = (memory.tpos.len(), memory.ptr_tpos.len());
        let outputs = self
            .attention
            .run(ort::inputs![
                "vision_feat" => view([1, FEATURES, f, f], &embedding.vision)?,
                "mem_feats" => view([n, MEMORY, f, f], &memory.feats)?,
                "mem_tpos" => view([n], &memory.tpos)?,
                "obj_ptrs" => view([m, FEATURES], &memory.ptrs)?,
                "obj_tpos" => view([m], &memory.ptr_tpos)?,
            ])
            .map_err(|e| e.to_string())?;
        take(&outputs, "pix_feat")
    }
}
