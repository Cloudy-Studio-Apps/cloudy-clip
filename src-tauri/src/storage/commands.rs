//! Tauri commands of the storage module. Each answers with a fresh report.

use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use tauri::{AppHandle, State};

use super::report::{StorageReport, report};
use super::usage::clear_folder;
use super::{Place, Storage, config};
use crate::error::{AppError, AppResult};

/// Runs blocking work off the async runtime.
async fn blocking<T: Send + 'static>(work: impl FnOnce() -> T + Send + 'static) -> AppResult<T> {
    tokio::task::spawn_blocking(work)
        .await
        .map_err(|e| AppError::Unavailable(e.to_string()))
}

/// Checks the room of both places, then measures everything.
async fn fresh(app: AppHandle, storage: Arc<Storage>) -> AppResult<StorageReport> {
    blocking(move || {
        storage.check_room(&app, Place::Cache);
        storage.check_room(&app, Place::Render);
        report(&storage)
    })
    .await
}

/// Both places, every kind with its size, and the previous folders.
#[tauri::command]
pub async fn storage_get(
    app: AppHandle,
    storage: State<'_, Arc<Storage>>,
) -> AppResult<StorageReport> {
    fresh(app, storage.inner().clone()).await
}

/// Moves `place` to `path` (its `Cloudy Clip` subfolder, see [`config::app_folder`]), or back
/// to the default with `None`. A folder inside a kind folder is refused. The folder left behind joins
/// the previous folders, so its files can be cleaned. Files already there are not moved.
#[tauri::command]
pub async fn storage_set_folder(
    app: AppHandle,
    storage: State<'_, Arc<Storage>>,
    place: Place,
    path: Option<String>,
) -> AppResult<StorageReport> {
    let picked = path.map(PathBuf::from);
    if picked.as_ref().is_some_and(|p| !p.is_absolute()) {
        return Err(AppError::InvalidInput(
            "That folder can't be written to.".into(),
        ));
    }
    let chosen = picked.as_deref().map(config::app_folder);
    if let Some(dir) = &chosen {
        let inside = storage.kinds().iter().any(|k| {
            [Place::Cache, Place::Render]
                .iter()
                .any(|&p| dir.starts_with(storage.root(p).join(k.id)))
        });
        if inside {
            return Err(AppError::InvalidInput(
                "That folder is inside Cloudy Clip's own files. Pick another.".into(),
            ));
        }
    }
    if let Some(dir) = chosen.clone() {
        let ok = blocking(move || config::writable(&dir, Duration::from_secs(1))).await?;
        if !ok {
            return Err(AppError::InvalidInput(
                "That folder can't be written to.".into(),
            ));
        }
    }
    let default = storage.default_root();
    let new_root = chosen.clone().unwrap_or_else(|| default.clone());
    // Effective roots come from the config under update's lock, so concurrent moves agree.
    let effective = |p: Place, dir: &Option<PathBuf>| match dir {
        Some(dir) if !storage.fallback(p) => dir.clone(),
        _ => default.clone(),
    };
    storage
        .update(Some(place), |c| {
            let cache = effective(Place::Cache, &c.cache);
            let render = effective(Place::Render, &c.render);
            let (old, other_root) = match place {
                Place::Cache => (cache, render),
                Place::Render => (render, cache),
            };
            match place {
                Place::Cache => c.cache = chosen,
                Place::Render => c.render = chosen,
            }
            if old != new_root && old != other_root && !c.previous.contains(&old) {
                c.previous.push(old);
            }
            c.previous.retain(|p| *p != new_root);
        })
        .await?;
    fresh(app, storage.inner().clone()).await
}

/// Clears one clearable kind (`kind`, `place` ignored), or with `kind` `None` every clearable
/// kind of `place`, or of both places when `place` is `None` too. Files in use and files still
/// being written stay.
#[tauri::command]
pub async fn storage_clear(
    app: AppHandle,
    storage: State<'_, Arc<Storage>>,
    kind: Option<String>,
    place: Option<Place>,
) -> AppResult<StorageReport> {
    let clearable: Vec<_> = storage
        .kinds()
        .into_iter()
        .filter(|k| k.clearable && (kind.is_some() || place.is_none_or(|p| k.place == p)))
        .collect();
    let targets: Vec<_> = match kind {
        Some(id) => {
            let found: Vec<_> = clearable.into_iter().filter(|k| k.id == id).collect();
            if found.is_empty() {
                return Err(AppError::InvalidInput(format!("{id} can't be cleared.")));
            }
            found
        }
        None => clearable,
    };
    let shared = storage.inner().clone();
    blocking(move || {
        let in_use = shared.in_use();
        for kind in targets {
            clear_folder(&shared.path(kind.id), &in_use);
        }
    })
    .await?;
    fresh(app, storage.inner().clone()).await
}

/// Clears the kind folders inside a previous folder. Nothing else there is touched.
#[tauri::command]
pub async fn storage_clear_previous(
    app: AppHandle,
    storage: State<'_, Arc<Storage>>,
    path: String,
) -> AppResult<StorageReport> {
    let folder = PathBuf::from(path);
    if !storage.config().previous.contains(&folder) {
        return Err(AppError::InvalidInput(
            "That isn't a previous folder.".into(),
        ));
    }
    let shared = storage.inner().clone();
    blocking(move || {
        // A place that fell back can be living in a previous folder again; spare what it uses.
        let in_use = shared.in_use();
        for kind in shared.kinds().into_iter().filter(|k| k.clearable) {
            clear_folder(&folder.join(kind.id), &in_use);
        }
    })
    .await?;
    fresh(app, storage.inner().clone()).await
}

/// Takes a folder off the previous list, leaving its files where they are.
#[tauri::command]
pub async fn storage_forget_previous(
    app: AppHandle,
    storage: State<'_, Arc<Storage>>,
    path: String,
) -> AppResult<StorageReport> {
    let folder = PathBuf::from(path);
    storage
        .update(None, |c| c.previous.retain(|p| *p != folder))
        .await?;
    fresh(app, storage.inner().clone()).await
}
