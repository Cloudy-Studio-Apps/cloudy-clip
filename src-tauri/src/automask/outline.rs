//! The outline of the object in a matte frame: its largest piece, traced with marching squares at
//! 0.5, in 0..1 of the picture. Also how many pieces and holes the frame has.

use std::collections::HashMap;
use std::collections::HashSet;

use serde::Serialize;

/// The most points an outline keeps; the traced edge is thinned to this.
const MAX_POINTS: usize = 256;

/// One matte frame's outline, at a source time.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Outline {
    pub at_us: u64,
    /// The closed edge of the largest piece, clockwise on screen, 0..1 of the picture. Empty when
    /// the frame holds no object.
    pub points: Vec<[f32; 2]>,
    /// Pieces of the object (specks under 1% of the largest don't count).
    pub pieces: u32,
    /// Holes in the object: background cut off from the picture's edge.
    pub holes: u32,
}

/// Labels the 4-connected runs of cells equal to `wanted` in a `w`×`h` grid; returns each cell's
/// label (0 for the others) and the sizes by label.
fn label(inside: &[bool], w: usize, h: usize, wanted: bool) -> (Vec<u32>, Vec<usize>) {
    let mut labels = vec![0u32; w * h];
    let mut sizes = vec![0usize];
    let mut stack = Vec::new();
    for start in 0..w * h {
        if inside[start] != wanted || labels[start] != 0 {
            continue;
        }
        let id = sizes.len() as u32;
        sizes.push(0);
        labels[start] = id;
        stack.push(start);
        while let Some(i) = stack.pop() {
            sizes[id as usize] += 1;
            let (x, y) = (i % w, i / w);
            let near = [
                (x > 0).then(|| i - 1),
                (x + 1 < w).then(|| i + 1),
                (y > 0).then(|| i - w),
                (y + 1 < h).then(|| i + w),
            ];
            for j in near.into_iter().flatten() {
                if inside[j] == wanted && labels[j] == 0 {
                    labels[j] = id;
                    stack.push(j);
                }
            }
        }
    }
    (labels, sizes)
}

/// The outline of `gray` (`w`×`h`, 0..255, white is the object) at `at_us`.
pub fn outline(gray: &[u8], w: usize, h: usize, at_us: u64) -> Outline {
    let empty = Outline {
        at_us,
        points: Vec::new(),
        pieces: 0,
        holes: 0,
    };
    if w < 2 || h < 2 || gray.len() < w * h {
        return empty;
    }
    // One empty pixel all around, so every piece is closed.
    let (pw, ph) = (w + 2, h + 2);
    let mut field = vec![0f32; pw * ph];
    for y in 0..h {
        for x in 0..w {
            field[(y + 1) * pw + x + 1] = f32::from(gray[y * w + x]) / 255.0;
        }
    }
    let inside: Vec<bool> = field.iter().map(|v| *v >= 0.5).collect();
    let (labels, sizes) = label(&inside, pw, ph, true);
    let Some((best, &biggest)) = sizes.iter().enumerate().skip(1).max_by_key(|(_, s)| **s) else {
        return empty;
    };
    let pieces = sizes
        .iter()
        .skip(1)
        .filter(|s| **s * 100 >= biggest)
        .count() as u32;
    // Background other than the part around the picture is holes; they are filled, so the largest
    // piece has one edge.
    let (outside, back) = label(&inside, pw, ph, false);
    let holes = back
        .iter()
        .enumerate()
        .skip(1)
        .filter(|(id, size)| outside[0] != *id as u32 && **size * 100 >= biggest)
        .count() as u32;
    for (i, v) in field.iter_mut().enumerate() {
        if !inside[i] {
            *v = if outside[i] == outside[0] { 0.0 } else { 1.0 };
        } else if labels[i] != best as u32 {
            *v = 0.0;
        }
    }
    let points = trace(&field, pw, ph)
        .into_iter()
        .map(|[x, y]| {
            [
                ((x - 0.5) / w as f32).clamp(0.0, 1.0),
                ((y - 0.5) / h as f32).clamp(0.0, 1.0),
            ]
        })
        .collect();
    Outline {
        at_us,
        points,
        pieces,
        holes,
    }
}

/// Marching squares at 0.5: the largest closed loop, thinned, clockwise on screen. Points are in
/// grid units.
fn trace(f: &[f32], w: usize, h: usize) -> Vec<[f32; 2]> {
    // An edge is `(y * w + x) * 2` (horizontal, right of (x, y)) or `+ 1` (vertical, below it).
    let at = |x: usize, y: usize| f[y * w + x];
    let spot = |edge: usize| -> [f32; 2] {
        let (i, vertical) = (edge / 2, edge % 2 == 1);
        let (x, y) = (i % w, i / w);
        let (a, b) = if vertical {
            (at(x, y), at(x, y + 1))
        } else {
            (at(x, y), at(x + 1, y))
        };
        let t = if (b - a).abs() < f32::EPSILON {
            0.5
        } else {
            (0.5 - a) / (b - a)
        };
        if vertical {
            [x as f32, y as f32 + t]
        } else {
            [x as f32 + t, y as f32]
        }
    };
    let mut links: HashMap<usize, Vec<usize>> = HashMap::new();
    for y in 0..h - 1 {
        for x in 0..w - 1 {
            let (tl, tr, br, bl) = (at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1));
            let case = usize::from(tl >= 0.5)
                | usize::from(tr >= 0.5) << 1
                | usize::from(br >= 0.5) << 2
                | usize::from(bl >= 0.5) << 3;
            let (top, bottom) = ((y * w + x) * 2, ((y + 1) * w + x) * 2);
            let (left, right) = ((y * w + x) * 2 + 1, (y * w + x + 1) * 2 + 1);
            let joined = (tl + tr + br + bl) / 4.0 >= 0.5;
            let pairs: &[(usize, usize)] = match case {
                1 | 14 => &[(left, top)],
                2 | 13 => &[(top, right)],
                3 | 12 => &[(left, right)],
                4 | 11 => &[(right, bottom)],
                6 | 9 => &[(top, bottom)],
                7 | 8 => &[(left, bottom)],
                5 if joined => &[(top, right), (left, bottom)],
                5 => &[(left, top), (right, bottom)],
                10 if joined => &[(left, top), (right, bottom)],
                10 => &[(top, right), (left, bottom)],
                _ => &[],
            };
            for &(a, b) in pairs {
                links.entry(a).or_default().push(b);
                links.entry(b).or_default().push(a);
            }
        }
    }
    let mut seen: HashSet<usize> = HashSet::new();
    let mut best: Vec<[f32; 2]> = Vec::new();
    let mut best_area = 0.0f32;
    let mut starts: Vec<usize> = links.keys().copied().collect();
    starts.sort_unstable();
    for start in starts {
        if !seen.insert(start) {
            continue;
        }
        let mut walk = vec![start];
        let mut here = start;
        while let Some(next) = links
            .get(&here)
            .and_then(|n| n.iter().copied().find(|e| !seen.contains(e)))
        {
            seen.insert(next);
            walk.push(next);
            here = next;
        }
        let spots: Vec<[f32; 2]> = walk.into_iter().map(spot).collect();
        let area = signed_area(&spots);
        if area.abs() > best_area.abs() || best.is_empty() {
            best_area = area;
            best = spots;
        }
    }
    if best_area < 0.0 {
        best.reverse();
    }
    let step = best.len().div_ceil(MAX_POINTS).max(1);
    best.into_iter().step_by(step).collect()
}

/// The shoelace area; positive is clockwise on screen (y down).
fn signed_area(p: &[[f32; 2]]) -> f32 {
    (0..p.len())
        .map(|i| {
            let (a, b) = (p[i], p[(i + 1) % p.len()]);
            a[0] * b[1] - b[0] * a[1]
        })
        .sum::<f32>()
        / 2.0
}
