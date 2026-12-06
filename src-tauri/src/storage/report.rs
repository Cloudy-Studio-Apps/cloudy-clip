//! What the Storage section shows: both places, every kind with its size, previous folders.

use serde::Serialize;

use super::usage::{held, size_of};
use super::{Place, Storage};

/// One place as Settings shows it.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaceInfo {
    place: Place,
    /// The folder in use.
    folder: String,
    /// The folder the user picked, if any.
    chosen: Option<String>,
    is_default: bool,
    /// The chosen folder failed its probe, so the default is in use.
    fallback: bool,
    free_bytes: u64,
    total_bytes: u64,
}

/// One declared kind and what its folder holds.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KindUsage {
    id: &'static str,
    place: Place,
    label: &'static str,
    description: &'static str,
    clearable: bool,
    bytes: u64,
    /// Bytes Clear would keep because something is using them.
    in_use_bytes: u64,
}

/// A folder files were moved away from. `bytes` is `None` when it isn't found.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviousFolder {
    folder: String,
    bytes: Option<u64>,
}

/// Everything the Storage section shows.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageReport {
    places: Vec<PlaceInfo>,
    kinds: Vec<KindUsage>,
    previous: Vec<PreviousFolder>,
}

/// Sizes, free space and folders for both places. Blocking: walks every kind folder.
pub fn report(storage: &Storage) -> StorageReport {
    let config = storage.config();
    let places = [Place::Cache, Place::Render]
        .into_iter()
        .map(|place| {
            let folder = storage.root(place);
            let chosen = match place {
                Place::Cache => &config.cache,
                Place::Render => &config.render,
            };
            let existing = folder.ancestors().find(|p| p.exists()).unwrap_or(&folder);
            PlaceInfo {
                place,
                folder: folder.to_string_lossy().into_owned(),
                chosen: chosen.as_ref().map(|c| c.to_string_lossy().into_owned()),
                is_default: chosen.is_none(),
                fallback: storage.fallback(place),
                free_bytes: fs2::available_space(existing).unwrap_or(0),
                total_bytes: fs2::total_space(existing).unwrap_or(0),
            }
        })
        .collect();
    let in_use = storage.in_use();
    let declared = storage.kinds();
    let kinds = declared
        .iter()
        .map(|kind| {
            let folder = storage.path(kind.id);
            let in_use_bytes = std::fs::read_dir(&folder)
                .map(|entries| {
                    entries
                        .flatten()
                        .filter(|e| held(&e.path(), &in_use))
                        .map(|e| size_of(&e.path()))
                        .sum()
                })
                .unwrap_or(0);
            KindUsage {
                id: kind.id,
                place: kind.place,
                label: kind.label,
                description: kind.description,
                clearable: kind.clearable,
                bytes: size_of(&folder),
                in_use_bytes,
            }
        })
        .collect();
    let previous = config
        .previous
        .iter()
        .map(|folder| PreviousFolder {
            folder: folder.to_string_lossy().into_owned(),
            // Only known kind folders count; anything else there isn't ours.
            bytes: folder
                .is_dir()
                .then(|| declared.iter().map(|k| size_of(&folder.join(k.id))).sum()),
        })
        .collect();
    StorageReport {
        places,
        kinds,
        previous,
    }
}
