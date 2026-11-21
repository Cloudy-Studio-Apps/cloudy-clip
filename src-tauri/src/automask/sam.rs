//! SAM 2.1 in four ONNX parts (`tools/automask/sam2.export.py`): the image encoder, the memory
//! attention, the mask decoder and the memory encoder. One `Sam` is one working size.

use std::path::{Path, PathBuf};

use ort::session::{Session, SessionOutputs};
use ort::value::TensorRef;

use super::frames::Frame;
use super::model::open;

/// The channels of SAM's features and of one memory entry.
const FEATURES: usize = 256;
const MEMORY: usize = 64;
/// SAM 2's input normalization (ImageNet).
const MEAN: [f32; 3] = [0.485, 0.456, 0.406];
const STD: [f32; 3] = [0.229, 0.224, 0.225];

/// A prompt point in 0..1 of the picture, with SAM's label: 1 include, 0 exclude, 2 and 3 a box's
/// top-left and bottom-right corners.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Point {
    pub x: f32,
    pub y: f32,
    pub label: f32,
}

/// What the image encoder made of one frame, reused by every click on it.
pub(crate) struct Embedding {
    side: usize,
    /// The decoder's input on a frame with no memory (`vision + no_mem_embed`).
    nomem: Vec<f32>,
    vision: Vec<f32>,
    high_res_0: Vec<f32>,
    high_res_1: Vec<f32>,
}

/// One frame's mask, as SAM's low-resolution logits (`side` square), with its scores.
pub(crate) struct Decoded {
    side: usize,
    logits: Vec<f32>,
    /// Object score logit: 0 or less means the object isn't in the frame.
    pub score: f32,
    /// SAM's predicted IoU of the mask, 0..1.
    pub iou: f32,
    obj_ptr: Vec<f32>,
    from_points: bool,
}

impl Decoded {
    /// The mask's probability as 8-bit gray at `width` x `height`: SAM's logits upscaled
    /// bilinearly (as SAM does, half-pixel centers), then the sigmoid.
    pub(crate) fn probability(&self, width: u32, height: u32) -> Vec<u8> {
        let (w, h, n) = (width as usize, height as usize, self.side);
        let axis = |out: usize| -> Vec<(usize, usize, f32)> {
            (0..out)
                .map(|i| {
                    let at =
                        ((i as f32 + 0.5) * n as f32 / out as f32 - 0.5).clamp(0.0, (n - 1) as f32);
                    let low = at.floor() as usize;
                    (low, (low + 1).min(n - 1), at - low as f32)
                })
                .collect()
        };
        let (xs, ys) = (axis(w), axis(h));
        let mut out = Vec::with_capacity(w * h);
        for &(y0, y1, fy) in &ys {
            let (r0, r1) = (&self.logits[y0 * n..], &self.logits[y1 * n..]);
            for &(x0, x1, fx) in &xs {
                let top = r0[x0] + (r0[x1] - r0[x0]) * fx;
                let bottom = r1[x0] + (r1[x1] - r1[x0]) * fx;
                let logit = top + (bottom - top) * fy;
                out.push((255.0 / (1.0 + (-logit).exp())).round() as u8);
            }
        }
        out
    }
}

/// One frame's entry in SAM's memory bank.
pub(crate) struct MemoryEntry {
    maskmem: Vec<f32>,
    obj_ptr: Vec<f32>,
}

/// The memory a tracked frame attends to: spatial memories with their time index into SAM's
/// `maskmem_tpos_enc` (6 for a clicked frame, `t_rel - 1` for the frame `t_rel` back), and object
/// pointers with their signed distance over the pointer span. Which entries, and their positions,
/// are the tracker's to choose (see the spike report).
#[derive(Default)]
pub(crate) struct Memory {
    feats: Vec<f32>,
    tpos: Vec<i64>,
    ptrs: Vec<f32>,
    ptr_tpos: Vec<f32>,
}

#[expect(dead_code, reason = "tracking builds the memory bank")]
impl Memory {
    pub(crate) fn spatial(&mut self, entry: &MemoryEntry, tpos: i64) {
        self.feats.extend_from_slice(&entry.maskmem);
        self.tpos.push(tpos);
    }

    pub(crate) fn pointer(&mut self, entry: &MemoryEntry, tpos: f32) {
        self.ptrs.extend_from_slice(&entry.obj_ptr);
        self.ptr_tpos.push(tpos);
    }
}

/// SAM 2.1's sessions at one working size.
pub(crate) struct Sam {
    side: usize,
    dir: PathBuf,
    gpu: bool,
    encoder: Session,
    attention: Session,
    plain_attention: bool,
    decoder: Session,
    memory: Session,
}

impl Sam {
    /// Opens the four parts for a working size. The memory attention is the fused one, or its
    /// plain-ops copy when the provider refuses it.
    pub(crate) fn load(dir: &Path, side: u32, gpu: bool) -> Result<Self, String> {
        let file = |name: &str| dir.join(name);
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
            gpu,
            encoder: open(&file("image_encoder.onnx"), gpu)?,
            attention,
            plain_attention,
            decoder: open(&file(&format!("mask_decoder.{side}.onnx")), gpu)?,
            memory: open(&file("memory_encoder.onnx"), gpu)?,
        })
    }

    pub(crate) fn gpu(&self) -> bool {
        self.gpu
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
        let outputs = self
            .encoder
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
    #[expect(dead_code, reason = "tracking remembers frames")]
    pub(crate) fn remember(
        &mut self,
        embedding: &Embedding,
        decoded: &Decoded,
    ) -> Result<MemoryEntry, String> {
        let (f, low) = (embedding.side, decoded.side);
        let outputs = self
            .memory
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
                self.attention = open(&file, self.gpu)?;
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

/// A borrowed tensor of a shape.
fn view<'a, T, const N: usize>(shape: [usize; N], data: &'a [T]) -> Result<TensorRef<'a, T>, String>
where
    T: ort::value::PrimitiveTensorElementType + Clone + std::fmt::Debug + 'static,
{
    TensorRef::from_array_view((shape, data)).map_err(|e| e.to_string())
}

/// Copies an output out of the session, which owns it until the next run.
fn take(outputs: &SessionOutputs, name: &str) -> Result<Vec<f32>, String> {
    let value = outputs
        .get(name)
        .ok_or_else(|| format!("SAM gave no {name}"))?;
    let (_, data) = value
        .try_extract_tensor::<f32>()
        .map_err(|e| e.to_string())?;
    Ok(data.to_vec())
}

fn first(outputs: &SessionOutputs, name: &str) -> Result<f32, String> {
    take(outputs, name)?
        .first()
        .copied()
        .ok_or_else(|| format!("SAM gave an empty {name}"))
}
