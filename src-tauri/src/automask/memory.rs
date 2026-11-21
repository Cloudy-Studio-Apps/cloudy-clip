//! SAM's memory bank while a segment is tracked: which frames a tracked frame attends to, and at
//! which time positions, as `SAM2Base._prepare_memory_conditioned_features` chooses them
//! (`num_maskmem = 7`, `max_obj_ptrs_in_encoder = 16`, stride 1; see the spike report).

use std::collections::HashMap;

/// Spatial memories of tracked frames: the 6 frames before.
const RECENT: i64 = 6;
/// Object pointers: up to 16 frames back.
const POINTERS: i64 = 16;
/// `maskmem_tpos_enc` index of a clicked frame.
const CLICKED_TPOS: i64 = 6;

/// One frame's entry in SAM's memory bank.
pub(crate) struct MemoryEntry {
    pub(super) maskmem: Vec<f32>,
    pub(super) obj_ptr: Vec<f32>,
}

/// The memory a tracked frame attends to: spatial memories with their index into SAM's
/// `maskmem_tpos_enc` (6 for a clicked frame, `t_rel - 1` for the frame `t_rel` back), and object
/// pointers with their signed distance over the pointer span.
#[derive(Default)]
pub(crate) struct Memory {
    pub(super) feats: Vec<f32>,
    pub(super) tpos: Vec<i64>,
    pub(super) ptrs: Vec<f32>,
    pub(super) ptr_tpos: Vec<f32>,
}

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

/// The bank of one segment, tracked in one direction: its clicked ends and the frames tracked
/// lately, by frame index within the segment.
pub(crate) struct Bank {
    /// +1 forwards, -1 backwards.
    dir: i64,
    /// The pointer span `D`: `min(frames, 16) - 1`.
    span: i64,
    clicked: Vec<(i64, MemoryEntry)>,
    tracked: HashMap<i64, MemoryEntry>,
}

impl Bank {
    /// A bank for a segment of `frames` frames, tracked forwards or not.
    pub(crate) fn new(frames: usize, forwards: bool) -> Self {
        let frames = i64::try_from(frames).unwrap_or(i64::MAX);
        Self {
            dir: if forwards { 1 } else { -1 },
            span: (frames.min(POINTERS) - 1).max(1),
            clicked: Vec::new(),
            tracked: HashMap::new(),
        }
    }

    /// A clicked end: a conditioning frame for every frame of the segment.
    pub(crate) fn click(&mut self, at: i64, entry: MemoryEntry) {
        self.clicked.push((at, entry));
    }

    /// A tracked frame; frames too far back to be used again are dropped.
    pub(crate) fn track(&mut self, at: i64, entry: MemoryEntry) {
        self.tracked.insert(at, entry);
        self.tracked.retain(|&t, _| (at - t).abs() < POINTERS);
    }

    /// What frame `f` attends to.
    pub(crate) fn memory(&self, f: i64) -> Memory {
        let mut memory = Memory::default();
        for (_, entry) in &self.clicked {
            memory.spatial(entry, CLICKED_TPOS);
        }
        for t_rel in 1..=RECENT {
            if let Some(entry) = self.tracked.get(&(f - self.dir * t_rel)) {
                memory.spatial(entry, t_rel - 1);
            }
        }
        // Only the clicked ends already passed: the other end of a two-ended segment is ahead.
        for (t, entry) in &self.clicked {
            let distance = (f - t) * self.dir;
            if distance >= 0 {
                memory.pointer(entry, distance as f32 / self.span as f32);
            }
        }
        for d in 1..=self.span {
            if let Some(entry) = self.tracked.get(&(f - self.dir * d)) {
                memory.pointer(entry, d as f32 / self.span as f32);
            }
        }
        memory
    }
}
