//! Media module: file registration, editing proxies, and the loopback media server.

pub mod commands;
pub(crate) mod denoise;
pub(crate) mod derived;
pub mod disks;
pub mod facts;
mod image;
pub mod levels;
pub mod peaks;
pub mod proxy;
pub mod registry;
pub(crate) mod reversed;
pub mod server;
mod stopper;

use std::sync::{Arc, RwLock};

use tauri::{App, Manager};

use crate::storage::{Kind, Place, Storage};

pub use proxy::stop;
pub use registry::MediaRegistry;

/// The kinds of files media keeps, each a folder of its place. [`derived::kind_of_name`] says
/// which one a cached file goes in.
pub const KINDS: [Kind; 7] = [
    Kind {
        id: "proxies",
        place: Place::Cache,
        label: "Proxies",
        description: "Light copies that play smoothly while you edit. Made again when needed.",
        clearable: true,
    },
    Kind {
        id: "reversed",
        place: Place::Cache,
        label: "Reversed copies",
        description: "Clips that play backwards. Made again when needed.",
        clearable: true,
    },
    Kind {
        id: "denoised",
        place: Place::Cache,
        label: "Cleaned sound",
        description: "Sound with its noise taken away. Made again when needed.",
        clearable: true,
    },
    Kind {
        id: "frames",
        place: Place::Cache,
        label: "Animation frames",
        description: "The frames of animated images. Made again when needed.",
        clearable: true,
    },
    Kind {
        id: "images",
        place: Place::Cache,
        label: "Converted images",
        description: "Pictures the preview can't show as they are. Made again when needed.",
        clearable: true,
    },
    Kind {
        id: "levels",
        place: Place::Cache,
        label: "Levels clips",
        description: "Tiny clips that check how video is drawn. Made again when needed.",
        clearable: true,
    },
    Kind {
        id: "masters",
        place: Place::Render,
        label: "Masters",
        description: "Full-size copies export draws from. Made again on the next export.",
        clearable: true,
    },
];

/// Base URL of the media server once it is listening (`None` until then or if it failed).
#[derive(Default)]
pub struct MediaServerUrl(pub RwLock<Option<String>>);

/// Declares media's kinds, creates the registry and proxy jobs, and starts the media server in
/// the background.
pub fn setup(app: &mut App) {
    let registry = Arc::new(MediaRegistry::default());
    app.manage(registry.clone());
    app.manage(MediaServerUrl::default());

    let storage = app.state::<Arc<Storage>>().inner().clone();
    for kind in KINDS {
        storage.declare(kind);
    }
    let held = registry.clone();
    storage.on_in_use(Box::new(move || held.paths_in_use()));
    // What a crash left half written.
    let swept = storage.clone();
    tauri::async_runtime::spawn(async move { proxy::sweep_kinds(&swept).await });
    app.manage(proxy::ProxyJobs::new(storage));

    let handle = app.handle().clone();
    tauri::async_runtime::spawn(async move {
        match server::start(registry).await {
            Ok(media) => {
                if let Ok(mut url) = handle.state::<MediaServerUrl>().0.write() {
                    *url = Some(media.base_url);
                }
            }
            Err(e) => eprintln!("[media] could not start the media server: {e}"),
        }
    });
}
