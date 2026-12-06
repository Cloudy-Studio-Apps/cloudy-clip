//! How much each kind and folder holds, and the clear that never leaves a kind folder.

use std::collections::HashSet;
use std::path::{Path, PathBuf};

use serde::Serialize;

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

/// Bytes of the files under `path`. Links are not followed.
pub fn size_of(path: &Path) -> u64 {
    let Ok(meta) = std::fs::symlink_metadata(path) else {
        return 0;
    };
    if meta.is_file() {
        return meta.len();
    }
    if !meta.is_dir() {
        return 0;
    }
    std::fs::read_dir(path)
        .map(|entries| entries.flatten().map(|e| size_of(&e.path())).sum())
        .unwrap_or(0)
}

/// Whether `entry` is, or holds, a path in use.
fn held(entry: &Path, in_use: &HashSet<PathBuf>) -> bool {
    in_use.iter().any(|p| p.starts_with(entry))
}

/// Deletes each entry directly inside `folder`, except `*.partial.*` ones and those holding
/// an in-use path, and returns the bytes freed. Links are removed, never followed; an entry
/// that can't be deleted stays; `folder` itself always stays.
pub fn clear_folder(folder: &Path, in_use: &HashSet<PathBuf>) -> u64 {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return 0;
    };
    let mut freed = 0;
    for entry in entries.flatten() {
        let path = entry.path();
        if entry.file_name().to_string_lossy().contains(".partial.") || held(&path, in_use) {
            continue;
        }
        let Ok(meta) = std::fs::symlink_metadata(&path) else {
            continue;
        };
        let bytes = size_of(&path);
        let removed = if meta.is_dir() {
            std::fs::remove_dir_all(&path)
        } else {
            std::fs::remove_file(&path)
        };
        if removed.is_ok() {
            freed += bytes;
        }
    }
    freed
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clear_stays_inside_and_keeps_partial_and_in_use() {
        let base = std::env::temp_dir().join(format!("cloudy-storage-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        let root = base.join("root");
        let outside = base.join("outside");
        let proxies = root.join("proxies");
        for dir in [
            proxies.join("x.frames"),
            proxies.join("deep.frames"),
            outside.clone(),
        ] {
            std::fs::create_dir_all(dir).unwrap();
        }
        for file in [
            proxies.join("a.mp4"),
            proxies.join("b.partial.mp4"),
            proxies.join("used.mp4"),
            proxies.join("x.frames/1.png"),
            proxies.join("deep.frames/7.png"),
            root.join("sibling.txt"),
            outside.join("keep.txt"),
        ] {
            std::fs::write(file, b"data").unwrap();
        }
        #[cfg(unix)]
        std::os::unix::fs::symlink(&outside, proxies.join("link")).unwrap();

        let in_use = HashSet::from([
            root.join("proxies/used.mp4"),
            root.join("proxies/deep.frames/7.png"),
        ]);
        let freed = clear_folder(&root.join("proxies"), &in_use);
        assert!(freed > 0);
        assert!(!root.join("proxies/a.mp4").exists());
        assert!(!root.join("proxies/x.frames").exists());
        assert!(root.join("proxies/b.partial.mp4").exists());
        assert!(root.join("proxies/used.mp4").exists());
        assert!(root.join("proxies/deep.frames/7.png").exists());
        assert!(root.join("proxies").is_dir());
        assert!(root.join("sibling.txt").exists());
        assert!(outside.join("keep.txt").exists());
        #[cfg(unix)]
        assert!(std::fs::symlink_metadata(root.join("proxies/link")).is_err());
        let _ = std::fs::remove_dir_all(&base);
    }
}
