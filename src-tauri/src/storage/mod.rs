//! Where Cloudy Clip keeps its files: a cache place and a render place, each a folder the
//! user can move. Other modules declare their kinds of files here and ask for paths.

pub mod commands;
pub mod config;
pub mod report;
pub mod usage;

use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, PoisonError, RwLock};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{App, AppHandle, Emitter, Manager};

use crate::error::AppResult;
use config::Config;

/// Free space under which a place is called low.
pub const LOW_SPACE: u64 = 5 * 1024 * 1024 * 1024;

/// One of the two folders everything lives under.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Place {
    /// Rebuildable files: proxies, thumbnails, models.
    Cache,
    /// Files the user keeps: renders and masters.
    Render,
}

impl Place {
    fn index(self) -> usize {
        match self {
            Place::Cache => 0,
            Place::Render => 1,
        }
    }
}

/// A kind of file a module keeps: a subfolder of a place.
#[derive(Clone, Copy, Debug)]
pub struct Kind {
    pub id: &'static str,
    pub place: Place,
    pub label: &'static str,
    pub description: &'static str,
    pub clearable: bool,
}

type InUse = Box<dyn Fn() -> Vec<PathBuf> + Send + Sync>;

struct State {
    config: Config,
    fallback: [bool; 2],
}

/// The folders, the declared kinds and the room checks. Managed as `Arc<Storage>`.
pub struct Storage {
    file: PathBuf,
    default: PathBuf,
    state: RwLock<State>,
    kinds: Mutex<Vec<Kind>>,
    providers: Mutex<Vec<InUse>>,
    warned: [AtomicBool; 2],
    /// Keeps `update` calls one after another.
    updating: tokio::sync::Mutex<()>,
}

/// Probes the chosen folders and manages `Arc<Storage>`.
pub fn setup(app: &mut App) {
    let default = app
        .path()
        .app_cache_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("cloudy-clip"));
    let file = app
        .path()
        .app_config_dir()
        .unwrap_or_else(|_| default.clone())
        .join("storage.json");
    let config = config::load(&file);
    let mut fallback = [false; 2];
    for (place, chosen) in [
        (Place::Cache, &config.cache),
        (Place::Render, &config.render),
    ] {
        if let Some(dir) = chosen
            && !config::writable(dir, Duration::from_secs(1))
        {
            eprintln!(
                "[storage] {place:?} folder {} is missing or not writable; using the default",
                dir.display()
            );
            fallback[place.index()] = true;
        }
    }
    app.manage(Arc::new(Storage::new(file, default, config, fallback)));
}

impl Storage {
    /// A storage with nothing declared yet.
    pub(crate) fn new(
        file: PathBuf,
        default: PathBuf,
        config: Config,
        fallback: [bool; 2],
    ) -> Self {
        Self {
            file,
            default,
            state: RwLock::new(State { config, fallback }),
            kinds: Mutex::default(),
            providers: Mutex::default(),
            warned: [AtomicBool::new(false), AtomicBool::new(false)],
            updating: tokio::sync::Mutex::new(()),
        }
    }

    fn read(&self) -> std::sync::RwLockReadGuard<'_, State> {
        self.state.read().unwrap_or_else(PoisonError::into_inner)
    }

    /// Registers a kind. A duplicate id is a programming error.
    #[allow(clippy::panic)]
    pub fn declare(&self, kind: Kind) {
        let mut kinds = self.kinds.lock().unwrap_or_else(PoisonError::into_inner);
        if kinds.iter().any(|k| k.id == kind.id) {
            panic!("storage kind declared twice: {}", kind.id);
        }
        kinds.push(kind);
    }

    /// Every declared kind.
    pub fn kinds(&self) -> Vec<Kind> {
        self.kinds
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    /// The default folder for both places.
    pub fn default_root(&self) -> PathBuf {
        self.default.clone()
    }

    /// Whether the chosen folder of `place` failed its probe, so the default is in use.
    pub fn fallback(&self, place: Place) -> bool {
        self.read().fallback[place.index()]
    }

    /// The folder in use for `place`: the chosen one unless it fell back.
    pub fn root(&self, place: Place) -> PathBuf {
        let state = self.read();
        let chosen = match place {
            Place::Cache => &state.config.cache,
            Place::Render => &state.config.render,
        };
        match chosen {
            Some(dir) if !state.fallback[place.index()] => dir.clone(),
            _ => self.default.clone(),
        }
    }

    /// The folder of a declared kind. No I/O.
    pub fn path(&self, id: &str) -> PathBuf {
        let kind = self.kinds().into_iter().find(|k| k.id == id);
        debug_assert!(kind.is_some(), "storage kind not declared: {id}");
        let place = kind.map_or(Place::Cache, |k| k.place);
        self.root(place).join(id)
    }

    /// The folder of a declared kind, created when missing.
    pub async fn dir(&self, id: &str) -> std::io::Result<PathBuf> {
        let path = self.path(id);
        tokio::fs::create_dir_all(&path).await?;
        Ok(path)
    }

    /// Registers a source of paths that must not be cleaned (open files, queued jobs).
    pub fn on_in_use(&self, provider: InUse) {
        self.providers
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .push(provider);
    }

    /// Every path any provider says is in use. Providers must not call back into `Storage`.
    pub fn in_use(&self) -> HashSet<PathBuf> {
        let providers = self
            .providers
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        providers.iter().flat_map(|p| p()).collect()
    }

    /// Free bytes where `place` lives. Under [`LOW_SPACE`] it emits `storage-low`, once per
    /// place per process.
    pub fn check_room(&self, app: &AppHandle, place: Place) -> u64 {
        let folder = self.root(place);
        let existing = folder.ancestors().find(|p| p.exists()).unwrap_or(&folder);
        let free = fs2::available_space(existing).unwrap_or(u64::MAX);
        if free < LOW_SPACE && !self.warned[place.index()].swap(true, Ordering::Relaxed) {
            let _ = app.emit(
                "storage-low",
                serde_json::json!({ "place": place, "freeBytes": free, "folder": folder }),
            );
        }
        free
    }

    /// Refuses with a readable message when `place` is under [`LOW_SPACE`].
    pub fn ensure_room(&self, app: &AppHandle, place: Place) -> Result<(), String> {
        let free = self.check_room(app, place);
        if free >= LOW_SPACE {
            return Ok(());
        }
        Err(format!(
            "Only {} free on {}. Free some space, or move Render files in Settings \u{2192} Storage.",
            human(free),
            self.root(place).display()
        ))
    }

    pub(super) fn config(&self) -> Config {
        self.read().config.clone()
    }

    /// Changes the config in one step: reads it, applies `change`, saves, then applies it.
    /// With `Some(place)`, that place's fallback and low-space guard reset, so a re-picked
    /// folder gets another try (probe it first); `None` leaves both alone.
    pub(super) async fn update(
        &self,
        place: Option<Place>,
        change: impl FnOnce(&mut Config),
    ) -> AppResult<Config> {
        let _turn = self.updating.lock().await;
        let mut config = self.config();
        change(&mut config);
        config::save(&self.file, &config).await?;
        let mut state = self.state.write().unwrap_or_else(PoisonError::into_inner);
        if let Some(place) = place {
            state.fallback[place.index()] = false;
            self.warned[place.index()].store(false, Ordering::Relaxed);
        }
        state.config = config.clone();
        Ok(config)
    }
}

/// Bytes as GB with one decimal, for messages.
fn human(bytes: u64) -> String {
    format!("{:.1} GB", bytes as f64 / (1024.0 * 1024.0 * 1024.0))
}
