//! Export module: FFmpeg processes that turn frames and sound into a finished file.
//!
//! Frames are drawn by the webview, so they match the preview, and arrive at [`frames`]. Sound is
//! mixed by FFmpeg from the original files ([`recipe`], its spec in [`spec`]). The system FFmpeg is used, as for proxies.

pub mod commands;
pub mod encoders;
mod frames;
pub mod job;
mod mixeffects;
mod mixgraph;
pub mod recipe;
pub(crate) mod soundfilters;
pub mod spec;

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};

use tauri::{App, Manager};

use crate::storage::{Kind, Place, Storage};
use job::Job;

/// The kinds of files export keeps while it works, in the Render place. Neither is cleared: each
/// holds only what running jobs need, and goes when they end.
pub const KINDS: [Kind; 2] = [
    Kind {
        id: "exports",
        place: Place::Render,
        label: "Export notes",
        description: "Notes of exports in progress, so a crash leaves no half-written file.",
        clearable: false,
    },
    Kind {
        id: "scratch",
        place: Place::Render,
        label: "Scratch",
        description: "Working files of sound analyses and beat finding while they run.",
        clearable: false,
    },
];

/// Exports running now, by id.
#[derive(Default)]
pub struct Jobs {
    running: RwLock<HashMap<String, Arc<Job>>>,
}

impl Jobs {
    pub(super) fn get(&self, id: &str) -> Option<Arc<Job>> {
        self.running.read().ok()?.get(id).cloned()
    }

    pub(super) fn add(&self, id: String, job: Arc<Job>) {
        if let Ok(mut running) = self.running.write() {
            running.insert(id, job);
        }
    }

    pub(super) fn take(&self, id: &str) -> Option<Arc<Job>> {
        self.running.write().ok()?.remove(id)
    }

    /// Stops every export and removes what each wrote, as the app quits.
    async fn cancel_all(&self) {
        let all: Vec<Arc<Job>> = self
            .running
            .write()
            .map(|mut running| running.drain().map(|(_, job)| job).collect())
            .unwrap_or_default();
        for job in all {
            job.cancel().await;
        }
    }
}

/// Base URL of the frame route once it is listening.
#[derive(Default)]
pub struct FrameUrl(RwLock<Option<String>>);

/// Where the notes saying which partial files are in progress go, and the scratch files of sound
/// jobs. Read when a job starts, so a folder moved meanwhile only changes where the next job goes.
pub struct PartialNotes(Arc<Storage>);

impl PartialNotes {
    /// The folder of the notes (`exports`); a note is a file named after its job.
    pub(crate) fn folder(&self) -> PathBuf {
        self.0.path("exports")
    }

    /// The folder of scratch files (`scratch`), noted like partial files.
    pub(crate) fn scratch(&self) -> PathBuf {
        self.0.path("scratch")
    }
}

/// Removes partial files a crash or a quit left behind. Each export leaves a note while it runs:
/// its partial files, one a line, the first the one its filter graph file is named after.
fn sweep_partials(notes: &Path) {
    let Ok(entries) = std::fs::read_dir(notes) else {
        return;
    };
    for entry in entries.flatten() {
        if let Ok(note) = std::fs::read_to_string(entry.path()) {
            if let Some(first) = note.lines().next() {
                let _ = std::fs::remove_file(recipe::script_of(Path::new(first)));
            }
            for partial in note.lines() {
                let _ = std::fs::remove_file(partial);
            }
        }
        let _ = std::fs::remove_file(entry.path());
    }
}

/// Creates the job list and starts the frame route.
pub fn setup(app: &mut App) {
    let jobs = Arc::new(Jobs::default());
    app.manage(jobs.clone());
    app.manage(FrameUrl::default());

    let storage = app.state::<Arc<Storage>>().inner().clone();
    for kind in KINDS {
        storage.declare(kind);
    }
    let notes = PartialNotes(storage);
    sweep_partials(&notes.folder());
    app.manage(notes);

    let handle = app.handle().clone();
    tauri::async_runtime::spawn(async move {
        match frames::start(jobs).await {
            Ok(url) => {
                if let Ok(mut slot) = handle.state::<FrameUrl>().0.write() {
                    *slot = Some(url);
                }
            }
            Err(e) => eprintln!("[export] could not start the frame route: {e}"),
        }
    });
}

/// Stops every export and sound measurement FFmpeg is running and removes what they wrote. Runs
/// as the app quits, before the process ends (nothing is dropped then, so `kill_on_drop` can't).
pub async fn stop(app: &tauri::AppHandle) {
    if let Some(jobs) = app.try_state::<Arc<Jobs>>() {
        jobs.cancel_all().await;
    }
    if let Some(notes) = app.try_state::<PartialNotes>() {
        sweep_partials(&notes.folder());
    }
}
