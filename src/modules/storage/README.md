# storage

Where the app keeps its big files. Settings › Storage shows two places, Cache (proxies, reversed and denoised copies, frames, masks) and Render files (masters made for export, the export's notes about half-written files, scratch), each with its folder, free space and what every kind takes. The user can move a place to another disk, reset it, clear a kind or all of a place, and clean up folders files were moved away from. Everything is user and machine state: it is not in the project, and agents have no tool for it. It works without a project open.

- **Tier:** feature
- **Requires:** `settings`
- **Contributes:** section `storage.section` (`settingsSections`, order 20)
- **Points it owns:** none
- **API:** none
- **Files:** `storage.service.ts` (the five Tauri commands, the folder dialog, the `storage-low` event), `storage.types.ts` (mirrors `src-tauri/src/storage/report.rs`), `logic/bytes.ts` (`formatBytes`), `logic/titles.ts`, `ui/` (`StorageSection`, `PlaceBlock`, `KindRow`, `PreviousFolders`)
- **Not yet:** the low-space notice can't open Settings (`notify` has no action)
- **Left out on purpose:** size limits and cleaning unused files (both need last-used tracking), moving existing files to a new folder, a cache folder per project (projects move between machines; this belongs to the user), MCP tools (machine settings, like the theme), anything in the app data folder.

A picked folder is never used as is: files go to its `Cloudy Clip` subfolder (unless the picked folder is named that already), so the kind folders (`images`, `masters`, …) can't be the user's own and Clear can't reach their files. Change… refuses a folder that isn't writable or that lies inside a kind folder. At launch a chosen place whose picked folder is missing or not writable falls back to the default for the session; the `Cloudy Clip` subfolder itself is created when missing.

The kinds are declared by the Rust side; the section renders whatever the report lists. Clear all of a place is one `storage_clear` call with `place` (no `kind`). Every action returns a fresh report that replaces the one shown. At startup the module listens for `storage-low` (an error notice with the free space) and notices a place whose chosen folder fell back to the default.

No commands and no MCP tools.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # What this folder exports.
storage.module.ts  # Storage: the Settings section for the cache and render folders, and the low-space notice.
storage.ref.ts  # Handle of the storage module.
storage.service.ts  # getStorage: Both places, every kind with its size, and the previous folders. Also setFolder, clearKind, clearPlace, clearPrevious, forgetPrevious, pickFolder, onLow.
storage.types.ts  # Types: Place, PlaceInfo, KindUsage, PreviousFolder, StorageReport, StorageLow.
logic/
  bytes.ts  # Bytes as text in 1024 steps: "812 GB", "140 MB", one decimal under 10.
  titles.ts  # What each place is called.
ui/
  KindRow.tsx  # One kind: what it is, how much it takes, and Clear.
  PlaceBlock.tsx  # One place: its folder, free space, Change/Reset, its kinds and Clear all.
  PreviousFolders.tsx  # Folders files were moved away from, with Clear and Forget.
  StorageSection.tsx  # The Storage section of Settings: where cache and render files go, what they take, clearing.
  index.ts  # What this folder exports.
```

<!-- file-tree:end -->
