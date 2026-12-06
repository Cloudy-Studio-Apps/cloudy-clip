# storage

Where the app keeps its big files. Settings › Storage shows two places, Cache (proxies, reversed and denoised copies, frames, masks) and Render files (exports), each with its folder, free space and what every kind takes. The user can move a place to another disk, reset it, clear a kind or all of a place, and clean up folders files were moved away from. Everything is user and machine state: it is not in the project, and agents have no tool for it. It works without a project open.

- **Tier:** feature
- **Requires:** `settings`
- **Contributes:** section `storage.section` (`settingsSections`, order 20)
- **Points it owns:** none
- **API:** none
- **Files:** `storage.service.ts` (the five Tauri commands, the folder dialog, the `storage-low` event), `storage.types.ts` (mirrors `src-tauri/src/storage/report.rs`), `logic/bytes.ts` (`formatBytes`), `ui/` (`StorageSection`, `PlaceBlock`, `KindRow`, `PreviousFolders`)
- **Not yet:** the low-space notice can't open Settings (`notify` has no action)

The kinds are declared by the Rust side; the section renders whatever the report lists. Clear all of a place is one `storage_clear` call with `place` (no `kind`). Every action returns a fresh report that replaces the one shown. At startup the module listens for `storage-low` (an error notice with the free space) and notices a place whose chosen folder fell back to the default.

No commands and no MCP tools.
