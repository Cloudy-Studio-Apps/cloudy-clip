//! How much each kind and folder holds, and the clear that never leaves a kind folder.

use std::collections::HashSet;
use std::path::{Path, PathBuf};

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
pub(super) fn held(entry: &Path, in_use: &HashSet<PathBuf>) -> bool {
    in_use.iter().any(|p| p.starts_with(entry))
}

/// Deletes each entry directly inside `folder`, except `*.partial.*` ones and those holding
/// an in-use path, and returns the bytes freed. Links are removed, never followed; an entry
/// that can't be deleted stays; `folder` itself always stays.
pub fn clear_folder(folder: &Path, in_use: &HashSet<PathBuf>) -> u64 {
    // A kind folder that is a link would clear wherever it points.
    if !std::fs::symlink_metadata(folder).is_ok_and(|m| m.is_dir()) {
        return 0;
    }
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
        #[cfg(unix)]
        {
            let linked = root.join("linked");
            std::os::unix::fs::symlink(&outside, &linked).unwrap();
            assert_eq!(clear_folder(&linked, &HashSet::new()), 0);
            assert!(outside.join("keep.txt").exists());
        }
        let _ = std::fs::remove_dir_all(&base);
    }
}
