//! What the mask decoder gives back for one frame, and its mask as 8-bit gray at any size.

/// A prompt point in 0..1 of the picture, with SAM's label: 1 include, 0 exclude, 2 and 3 a box's
/// top-left and bottom-right corners.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Point {
    pub x: f32,
    pub y: f32,
    pub label: f32,
}

/// One frame's mask, as SAM's low-resolution logits (`side` square), with its scores.
pub(crate) struct Decoded {
    pub(super) side: usize,
    pub(super) logits: Vec<f32>,
    /// Object score logit: 0 or less means the object isn't in the frame.
    pub score: f32,
    /// SAM's predicted IoU of the mask, 0..1.
    pub iou: f32,
    pub(super) obj_ptr: Vec<f32>,
    pub(super) from_points: bool,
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

/// A picture of `size` (as shown) scaled to a long side of at most `side`, at least 1x1.
pub(crate) fn fit(size: (u64, u64), side: u64) -> (u32, u32) {
    let (width, height) = size;
    let scale = (side as f64 / width.max(height).max(1) as f64).min(1.0);
    let out = |v: u64| ((v as f64 * scale).round() as u32).max(1);
    (out(width), out(height))
}
