//! The saved choice of folders (`storage.json`) and the probe that tells whether one works.

use std::path::{Path, PathBuf};
use std::sync::mpsc;
use std::time::Duration;

use serde::{Deserialize, Serialize};

use crate::error::AppResult;

/// Where the user put each place. `None` means the default folder.
#[derive(Clone, Default, Serialize, Deserialize, PartialEq, Debug)]
pub struct Config {
    pub cache: Option<PathBuf>,
    pub render: Option<PathBuf>,
    /// Folders files were moved away from, kept so they can be offered for cleaning.
    #[serde(default)]
    pub previous: Vec<PathBuf>,
}

/// Reads the config; defaults when the file is missing or unreadable.
pub fn load(file: &Path) -> Config {
    std::fs::read_to_string(file)
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

/// Writes the config atomically.
pub async fn save(file: &Path, config: &Config) -> AppResult<()> {
    let text = serde_json::to_string_pretty(config)
        .map_err(|e| crate::error::AppError::InvalidInput(e.to_string()))?;
    crate::workspace::write_atomic(file, &text).await
}

/// Whether `dir` can be created and written to within `timeout`. The probe runs on its own
/// thread, so a dead disk costs the timeout; the hung thread is left behind.
pub fn writable(dir: &Path, timeout: Duration) -> bool {
    let dir = dir.to_path_buf();
    let (sender, receiver) = mpsc::channel();
    std::thread::spawn(move || {
        let probe = dir.join(".cloudy-clip-probe");
        let ok = std::fs::create_dir_all(&dir)
            .and_then(|()| std::fs::write(&probe, b"ok"))
            .and_then(|()| std::fs::remove_file(&probe))
            .is_ok();
        let _ = sender.send(ok);
    });
    receiver.recv_timeout(timeout).unwrap_or(false)
}
