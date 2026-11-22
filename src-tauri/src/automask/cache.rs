//! Tauri commands that count and clear what auto masks keep in the cache.

use std::sync::Arc;

use tauri::State;

use super::AutomaskState;
use crate::error::AppResult;
use crate::media::MediaRegistry;
use crate::media::proxy::ProxyJobs;

/// Whether a file of the cache is auto masks': raw results, mattes, stills, reversed mattes.
fn ours(file_name: &str) -> bool {
    file_name.contains(".automask-")
}

/// The bytes every auto mask file in the cache takes (raw results, mattes, stills).
#[tauri::command]
pub async fn automask_storage(jobs: State<'_, ProxyJobs>) -> AppResult<u64> {
    let mut entries = match tokio::fs::read_dir(jobs.cache_dir()).await {
        Ok(entries) => entries,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(0),
        Err(e) => return Err(e.into()),
    };
    let mut bytes = 0;
    while let Some(entry) = entries.next_entry().await? {
        if ours(&entry.file_name().to_string_lossy()) {
            let meta = entry.metadata().await?;
            bytes += if meta.is_file() { meta.len() } else { 0 };
        }
    }
    Ok(bytes)
}

/// Deletes every auto mask file in the cache (not those being written) and stops serving them;
/// they're made again when wanted. Other cache files are never touched.
#[tauri::command]
pub async fn automask_clear(
    state: State<'_, AutomaskState>,
    registry: State<'_, Arc<MediaRegistry>>,
    jobs: State<'_, ProxyJobs>,
) -> AppResult<()> {
    let mut entries = match tokio::fs::read_dir(jobs.cache_dir()).await {
        Ok(entries) => entries,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(()),
        Err(e) => return Err(e.into()),
    };
    while let Some(entry) = entries.next_entry().await? {
        let file_name = entry.file_name().to_string_lossy().into_owned();
        let whole = entry.file_type().await.is_ok_and(|kind| kind.is_file());
        if whole && ours(&file_name) && !file_name.contains(".partial.") {
            // One open elsewhere stays.
            let _ = tokio::fs::remove_file(entry.path()).await;
        }
    }
    registry.forget_derived_where(|name| name.contains("automask-"));
    state.index.clear();
    Ok(())
}
