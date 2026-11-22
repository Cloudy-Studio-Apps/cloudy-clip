//! Refining a mask's probability, in the matte's order: [`consistency`] over time, [`clean_up`]
//! of specks and holes, [`edge_detail`] that follows the picture, then [`to_alpha`]. Each value
//! is 0..100; 0 leaves the mask as it is.

use super::frames::Frame;

/// A mask's probability, 0..1 a pixel, rows top to bottom.
pub(crate) struct Plane {
    pub width: u32,
    pub height: u32,
    pub data: Vec<f32>,
}

impl Plane {
    /// From 8-bit gray.
    pub(crate) fn from_gray(width: u32, height: u32, gray: &[u8]) -> Self {
        let data = gray.iter().map(|&v| f32::from(v) / 255.0).collect();
        Self {
            width,
            height,
            data,
        }
    }
}

/// How many frames on each side [`consistency`] averages over.
pub(crate) fn reach(amount: u8) -> usize {
    (3.0 * f32::from(amount.min(100)) / 100.0).round() as usize
}

/// Each pixel averaged with the frames up to [`reach`] on each side, a neighbour weighing less
/// the more it differs from the frame's own value (nothing from half a probability apart), so
/// still edges steady and moving ones don't smear. The frames must be the same size.
pub(crate) fn consistency(frames: &mut [Plane], amount: u8) {
    let radius = reach(amount);
    if radius == 0 || frames.len() < 2 {
        return;
    }
    let original: Vec<Vec<f32>> = frames.iter().map(|p| p.data.clone()).collect();
    let last = frames.len() - 1;
    for (c, plane) in frames.iter_mut().enumerate() {
        let neighbours: Vec<&Vec<f32>> = (c.saturating_sub(radius)..=(c + radius).min(last))
            .filter(|&n| n != c)
            .filter_map(|n| original.get(n))
            .collect();
        for (i, value) in plane.data.iter_mut().enumerate() {
            let centre = *value;
            let (mut sum, mut weight) = (centre, 1.0);
            for q in neighbours.iter().filter_map(|n| n.get(i)) {
                let w = (1.0 - 2.0 * (q - centre).abs()).max(0.0);
                sum += w * q;
                weight += w;
            }
            *value = sum / weight;
        }
    }
}

/// Removes the 8-connected pieces of the object and fills the holes in it (background pieces not
/// touching the picture's edge) smaller than `0.005 × amount / 100` of the picture's area.
pub(crate) fn clean_up(plane: &mut Plane, amount: u8) {
    let (w, h) = (plane.width as usize, plane.height as usize);
    let limit = (0.005 * f64::from(amount.min(100)) / 100.0 * (w * h) as f64) as usize;
    if limit == 0 || plane.data.len() != w * h {
        return;
    }
    let data = &mut plane.data;
    let mut seen = vec![false; w * h];
    let (mut stack, mut piece) = (Vec::new(), Vec::new());
    for start in 0..w * h {
        if seen[start] {
            continue;
        }
        let object = data[start] >= 0.5;
        let mut edge = false;
        seen[start] = true;
        stack.push(start);
        piece.clear();
        while let Some(i) = stack.pop() {
            piece.push(i);
            let (x, y) = (i % w, i / w);
            edge |= x == 0 || y == 0 || x + 1 == w || y + 1 == h;
            for ny in y.saturating_sub(1)..=(y + 1).min(h - 1) {
                for nx in x.saturating_sub(1)..=(x + 1).min(w - 1) {
                    let j = ny * w + nx;
                    if !seen[j] && (data[j] >= 0.5) == object {
                        seen[j] = true;
                        stack.push(j);
                    }
                }
            }
        }
        if piece.len() < limit && (object || !edge) {
            let value = if object { 0.0 } else { 1.0 };
            for &i in &piece {
                data[i] = value;
            }
        }
    }
}

/// A guided filter (He et al., gray guide) with `guide` (the source frame at the plane's size),
/// applied within its radius of the 0.5 contour, so hair and soft edges follow the picture. Its
/// radius and epsilon grow with `amount`.
pub(crate) fn edge_detail(plane: &mut Plane, guide: &Frame, amount: u8) {
    let (w, h) = (plane.width as usize, plane.height as usize);
    if amount == 0 || guide.width != plane.width || guide.height != plane.height {
        return;
    }
    let t = f32::from(amount.min(100)) / 100.0;
    let radius = 1 + (t * w.max(h) as f32 / 128.0).round() as usize;
    let eps = 1e-4 + 9e-4 * t;
    let luma: Vec<f32> = guide
        .rgb
        .chunks_exact(3)
        .map(|p| {
            (0.299 * f32::from(p[0]) + 0.587 * f32::from(p[1]) + 0.114 * f32::from(p[2])) / 255.0
        })
        .collect();
    let p = &plane.data;
    if luma.len() != w * h || p.len() != w * h {
        return;
    }
    let mean = |v: &[f32]| box_mean(v, w, h, radius);
    let product =
        |a: &[f32], b: &[f32]| -> Vec<f32> { a.iter().zip(b).map(|(x, y)| x * y).collect() };
    let object: Vec<f32> = p
        .iter()
        .map(|&v| if v >= 0.5 { 1.0 } else { 0.0 })
        .collect();
    let band = mean(&object);
    let (mean_i, mean_p) = (mean(&luma), mean(p));
    let (corr_ii, corr_ip) = (mean(&product(&luma, &luma)), mean(&product(&luma, p)));
    let mut a = vec![0.0; w * h];
    let mut b = vec![0.0; w * h];
    for i in 0..w * h {
        let var = corr_ii[i] - mean_i[i] * mean_i[i];
        let cov = corr_ip[i] - mean_i[i] * mean_p[i];
        a[i] = cov / (var + eps);
        b[i] = mean_p[i] - a[i] * mean_i[i];
    }
    let (mean_a, mean_b) = (mean(&a), mean(&b));
    for i in 0..w * h {
        // Inside the band its window holds both the object and the background.
        if band[i] > 0.0 && band[i] < 1.0 {
            plane.data[i] = (mean_a[i] * luma[i] + mean_b[i]).clamp(0.0, 1.0);
        }
    }
}

/// The mean of each pixel's window of `radius` (clipped at the picture's edge), by summed areas.
fn box_mean(v: &[f32], w: usize, h: usize, radius: usize) -> Vec<f32> {
    let stride = w + 1;
    let mut sums = vec![0f64; stride * (h + 1)];
    for y in 0..h {
        let mut row = 0f64;
        for x in 0..w {
            row += f64::from(v[y * w + x]);
            sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row;
        }
    }
    let mut out = Vec::with_capacity(w * h);
    for y in 0..h {
        let (y0, y1) = (y.saturating_sub(radius), (y + radius + 1).min(h));
        for x in 0..w {
            let (x0, x1) = (x.saturating_sub(radius), (x + radius + 1).min(w));
            let sum = sums[y1 * stride + x1] - sums[y0 * stride + x1] - sums[y1 * stride + x0]
                + sums[y0 * stride + x0];
            out.push((sum / ((y1 - y0) * (x1 - x0)) as f64) as f32);
        }
    }
    out
}

/// The probability as 8-bit alpha, through a soft threshold: smoothstep from 0.4 to 0.6.
pub(crate) fn to_alpha(plane: &Plane) -> Vec<u8> {
    plane
        .data
        .iter()
        .map(|&p| {
            let t = ((p - 0.4) / 0.2).clamp(0.0, 1.0);
            (t * t * (3.0 - 2.0 * t) * 255.0).round() as u8
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A 100 x 100 plane (a clean up of 100 removes what is under 50 px) with `on` squares set.
    fn plane(squares: &[(usize, usize, usize, f32)]) -> Plane {
        let mut data = vec![0.0; 100 * 100];
        for &(x0, y0, side, value) in squares {
            for y in y0..y0 + side {
                for x in x0..x0 + side {
                    data[y * 100 + x] = value;
                }
            }
        }
        Plane {
            width: 100,
            height: 100,
            data,
        }
    }

    #[test]
    fn clean_up_removes_specks_and_fills_holes_under_the_area() {
        let mut p = plane(&[
            (30, 30, 40, 1.0), // the object
            (35, 35, 5, 0.0),  // a 25 px hole: filled
            (50, 50, 8, 0.0),  // a 64 px hole: kept
            (5, 5, 3, 1.0),    // a 9 px speck: removed
            (80, 80, 10, 1.0), // a 100 px piece: kept
        ]);
        clean_up(&mut p, 100);
        let at = |x: usize, y: usize| p.data[y * 100 + x];
        assert_eq!(
            (at(37, 37), at(53, 53), at(6, 6), at(85, 85), at(31, 31)),
            (1.0, 0.0, 0.0, 1.0, 1.0)
        );
    }

    #[test]
    fn to_alpha_is_a_soft_threshold_from_0_4_to_0_6() {
        let p = Plane {
            width: 4,
            height: 1,
            data: vec![0.3, 0.4, 0.6, 0.7],
        };
        assert_eq!(to_alpha(&p), [0, 0, 255, 255]);
    }
}
