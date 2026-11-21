//! Auto masks: SAM 2.1 (bundled under `resources/automask`, exported by
//! `tools/automask/sam2.export.py`) run through ONNX Runtime. The model and its sessions
//! ([`model`]), frames from FFmpeg ([`frames`]), SAM's parts ([`sam`]) and picking a frame
//! ([`pick`]).

pub mod commands;
pub(crate) mod frames;
pub(crate) mod model;
pub(crate) mod pick;
pub(crate) mod sam;

use std::sync::Arc;

use serde::Serialize;
use tauri::{App, AppHandle, Emitter, Manager};

use model::Models;
use pick::Picks;

/// The model and the frames picked last. One per app.
pub struct AutomaskState {
    models: Arc<Models>,
    picks: Picks,
}

/// Something the user should know, sent as `automask://notice`.
#[derive(Clone, Serialize)]
struct Notice {
    message: String,
}

/// Finds the bundled model; its sessions load the first time they're used.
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
    app.manage(AutomaskState {
        models: Arc::new(Models::new(dir, notify)),
        picks: Picks::default(),
    });
}

/// Stops what auto masks are running, as the app quits. Picking holds nothing past its call;
/// tracking cancels its jobs here.
pub async fn stop(_app: &AppHandle) {}
