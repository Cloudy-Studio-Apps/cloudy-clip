//! Auto masks: SAM 2.1 (bundled under `resources/automask`, exported by
//! `tools/automask/sam2.export.py`) run through ONNX Runtime. The model and its sessions
//! ([`model`], [`onnx`]), frames from FFmpeg ([`frames`]), SAM's parts ([`sam`], [`decoded`],
//! [`memory`]), picking a frame ([`pick`]), tracking segments ([`track`], [`queue`]) into raw
//! results ([`raw`]), and refining those ([`refine`]) into matte files ([`matte`], [`still`],
//! [`mattes`]), kept in the `masks` storage kind.

pub mod commands;
pub(crate) mod decoded;
pub(crate) mod frames;
pub(crate) mod matte;
pub mod mattes;
pub(crate) mod memory;
pub(crate) mod model;
pub(crate) mod onnx;
pub(crate) mod outline;
pub(crate) mod pick;
pub(crate) mod queue;
pub(crate) mod raw;
pub(crate) mod refine;
pub(crate) mod sam;
pub mod segments;
pub(crate) mod still;
pub(crate) mod track;

use std::sync::Arc;

use serde::Serialize;
use tauri::{App, AppHandle, Emitter, Manager};

use crate::media::proxy::sweep_partials;
use crate::storage::{Kind, Place, Storage};
use model::Models;
use pick::Picks;
use queue::Queue;
use raw::RawIndex;

/// The model, the frames picked last, the tracking queue and the raw files read. One per app.
pub struct AutomaskState {
    models: Arc<Models>,
    picks: Picks,
    queue: Queue,
    index: Arc<RawIndex>,
}

/// Something the user should know, sent as `automask://notice`.
#[derive(Clone, Serialize)]
struct Notice {
    message: String,
}

/// Raw results, mattes and stills, under their source file's version (`….automask-…`).
pub const MASKS: Kind = Kind {
    id: "masks",
    place: Place::Cache,
    label: "Auto masks",
    description: "Tracked masks and their mattes. Made again when needed.",
    clearable: true,
};

/// Declares the `masks` kind and finds the bundled model; its sessions load the first time
/// they're used.
pub fn setup(app: &mut App) {
    let dir = app
        .path()
        .resource_dir()
        .map(|dir| dir.join("resources").join("automask"))
        .unwrap_or_default();
    let handle = app.handle().clone();
    let notify = move |message: String| {
        let _ = handle.emit("automask://notice", Notice { message });
    };
    let index: Arc<RawIndex> = Arc::default();
    let storage = app.state::<Arc<Storage>>().inner().clone();
    storage.declare(MASKS);
    let held = index.clone();
    storage.on_in_use(Box::new(move || held.paths()));
    // What a crash left half written.
    let swept = storage.path(MASKS.id);
    tauri::async_runtime::spawn(async move { sweep_partials(&swept).await });
    app.manage(AutomaskState {
        models: Arc::new(Models::new(dir, notify)),
        picks: Picks::default(),
        queue: Queue::default(),
        index,
    });
}

/// Stops what auto masks are running, as the app quits: every segment is cancelled, and the one
/// running deletes its partial file. Picking holds nothing past its call.
pub async fn stop(app: &AppHandle) {
    if let Some(state) = app.try_state::<AutomaskState>() {
        state.queue.stop().await;
    }
    if let Some(storage) = app.try_state::<Arc<Storage>>() {
        sweep_partials(&storage.path(MASKS.id)).await;
    }
}
