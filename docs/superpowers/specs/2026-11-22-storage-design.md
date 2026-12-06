# Storage: cache and render folders — design

Agreed in conversation on 2026-11-22.

## Intent

Cloudy Clip should behave like a professional editor on a busy machine. After Effects gets laggy
when its cache shares an overloaded main disk, and moving the cache to another disk fixes it. Cloudy
Clip gets the same control: the user picks where the files it makes for itself live, sees how
much room they take, and clears them. Settings becomes reachable from the start screen, so this
can be set before a project is open.

## Goals

- **Two folders, chosen by the user, per machine:**
  - **Cache:** files read constantly while editing. Proxies, reversed copies, denoised sound,
    the frames of animated images, PNGs of images the webview can't show, levels clips.
  - **Render files:** full-size masters made for export (large, written while sources are read),
    the export's notes about half-written files, and scratch files of sound analyses.
- **A storage utility on the Rust side.**
  - Each module declares a **kind**: `id`, `place` (`Cache` or `Render`), `label`, `description`.
  - It asks the utility for the kind's folder, `<place folder>/<id>/`, created when asked for.
  - No module builds a cache path itself.
- **A Storage section in Settings.** For each place:
  - its folder, with Change… and Reset to default;
  - the disk's free and total space;
  - every kind in it, with its size, the part in use, and Clear;
  - and Clear all.
  - Previous folders still holding files are listed, with their size, Clear and Forget.
- **The Settings gear on the start screen.**
- **Changing a folder takes effect at once.**
  - New files go to the new folder.
  - Nothing is moved. Files are rebuilt there when next needed (After Effects and Resolve work
    the same way).
  - The old folder joins the "previous folders" list.
- **Safe clearing.** Clear never deletes:
  - a file being written (`*.partial.*`);
  - a file the open project's media uses;
  - anything outside the kind's own folder.
- **Low-space warning.**
  - When the disk of either place has under **5 GB** free, a notice says so once per place per
    session, and opens Settings when pressed.
  - Free space is checked at launch, after a folder change, and before each job that writes
    to a kind.
  - Making a master is refused under 5 GB free, with a message that names the disk and the
    way out (free space, or move Render files in Settings → Storage). An export that needs that
    master stops with that message.
- **A folder check.**
  - A picked folder is never used as is: files go to its `Cloudy Clip` subfolder (unless it is
    named that already), so kind folders can't be the user's own (`~/images`, `D:\Images`).
    The path is normalized lexically (`.` and `..` resolved).
  - Change… refuses a folder that isn't writable (it writes and removes a probe file) or that
    lies inside a kind folder.
  - At launch, a chosen folder whose picked folder is missing or not writable (an external disk not plugged in)
    falls back to the default for that session, with one notice. The choice is kept, so
    plugging the disk back in and restarting uses it again.

## Non-goals

- Size limits per folder with automatic cleaning of the oldest files, and "clean files unused for
  N days". Both need last-used tracking; they come later.
- JavaScript plugins declaring their own kinds. This comes with the plugin work.
- Moving existing files to a new folder.
- A cache folder per project (projects move between machines; this setting belongs to the user).
- MCP tools. The folders are the user's machine settings, like the theme, so agents neither read
  nor change them.
- Anything in the app data folder (recent list, fonts, webview storage). That isn't cache.

## Anti-goals

- **The app fails to start** because a folder is missing or slow.
- **Clearing breaks playback** or an export under way.
- **A delete reaches outside a kind's folder,** whatever folder the user picked (even `/` or
  their home).

## Constraints

- **Rust owns the folders.** They're needed at `setup`, before any JavaScript runs.
  - The choice lives in `storage.json` in the app config folder: `{ cache, render, previous }`.
    `cache` and `render` are an absolute path or `null` (the default); `previous` is a list of
    paths.
  - The default for both places is the app cache folder (`app_cache_dir`, as today). Kind ids
    are unique, so both places can share it.
- **No legacy support** (project rule).
  - Today masters, reversed copies, denoised sound, frames and PNGs sit in `proxies/` beside
    the proxies. They move to their own kinds' folders.
  - Old files in `proxies/` are removed when Proxies is cleared. `levels-*.mp4` left at the
    cache folder's root are not shown.
  - Nothing is migrated.
- **Layering.**
  - The Rust utility is `src-tauri/src/storage/`, registering its own Tauri commands.
  - The JavaScript side is a feature module `storage` (`src/modules/storage/`). It contributes
    the Settings section, owns `storage.service.ts` (the native calls) and turns the low-space
    event into a notice.
  - The start screen (workspace, core) can't use `settings` (a feature). Workspace therefore
    owns a new point, `startScreenItems` (`workspace.points.ts`), and `settings` contributes
    its gear to it.
- **Keys and Esc over the start screen.**
  - The start screen stops key events at its root. Today a Settings window opened from its gear
    would therefore never see Esc: the focus stays on the gear, inside the start screen, and Esc
    closes the start screen instead.
  - `Dialog` (`@/ui`) moves focus into itself when it opens and gives it back when it closes.
    That fixes this for every dialog.
- **No React state on per-frame paths;** semantic tokens only; dotted file names; TSDoc on
  exports; a README per folder (project rules).
- **Tests.** One Rust test, because a wrong delete destroys user files:
  - Clear removes only files inside the kind's folder;
  - it skips `*.partial.*` and in-use names;
  - it leaves the parent folder and its siblings alone.
  - Nothing else is tested (rule 3).

## Approaches

- **A. Two folders, Cache and Render (picked).** Proxies sit on the fast disk, and big export
  masters stay off it. This is the split that fixes the lag the user saw in After Effects.
- **B. One folder.** Simpler, but proxies and export masters fight over the same disk on long
  4K exports.
- **C. Per-project working folders (Resolve).** Rejected: paths don't travel between machines,
  and the setting is the user's, not the project's.

## Decided

- The Rust API, in outline:
  `Place { Cache, Render }`, `Kind { id, place, label, description }`,
  `Storage::declare(kind)`, `Storage::dir(id) -> Result<PathBuf>` (creates it),
  `Storage::on_in_use(fn)`.
  - Media gives the names in use: the cache stems of every registered file.
- **Kinds and their owners:**

  | Kind       | Owner  | Place  |
  | ---------- | ------ | ------ |
  | `proxies`  | media  | Cache  |
  | `reversed` | media  | Cache  |
  | `denoised` | media  | Cache  |
  | `frames`   | media  | Cache  |
  | `images`   | media  | Cache  |
  | `levels`   | media  | Cache  |
  | `masters`  | media  | Render |
  | `exports`  | export | Render |
  | `scratch`  | export | Render |
  - `reversed.master` (a reversed full-size copy) is a master.
  - Labels and descriptions are one line each, for example "Proxies: smaller copies for smooth
    playback. Rebuilt when needed."

- **Commands:**
  - `storage_get`: places with folder, default or chosen, fallback flag, disk free and total,
    and each kind with bytes and bytes in use; plus previous folders with bytes.
  - `storage_set_folder(place, path | null)`: checks, saves, applies.
  - `storage_clear(kindId | null)`, where `null` is every kind.
  - `storage_clear_previous(path)`, `storage_forget_previous(path)`.
  - The event `storage-low` carries `{ place, freeBytes, folder }`.
- **A file already playing** keeps streaming from where it is; only new work goes to the new
  folder.
- **The start screen's gear** opens Settings the normal way. It does not jump to the Storage
  section.
- **The Storage section's look:** one block per place, like this.

  ```
  Cache                                    Change…  Reset
  D:\ClipCache · 812 GB free of 1 TB
    Proxies    Smaller copies for smooth playback    2.1 GB (300 MB in use)  Clear
    Reversed   …                                      140 MB                  Clear
                                                             Clear all
  Render files                             Change…  Reset
  …
  Previous folders
    /mnt/old/cache · 3.2 GB                           Clear  Forget
  ```

## Settled after the builder check (my calls)

1. **Which kind a file belongs to:** the name after its stem decides, so each name maps to one
   kind.
   - `master.mp4` → masters; `reversed.mp4` → reversed; `denoised.*` → denoised;
     `frames` → frames; `png` → images; other `mp4`/`m4a` → proxies.
   - A copy of a copy (a reversed copy's master, `<reversed stem>.master.mp4`) goes by its own
     name: masters.
   - `derived.rs::cached_from` scans every folder of media's kinds, in both places, instead of
     one folder.
2. **What "in use" means:** whatever the media registry has registered this session.
   - Its originals' stems, and the stems of the derived files it serves (so a reversed copy's
     master counts).
   - Levels clips registered as `media-levels-*`.
   - The `exports` notes of running jobs.
   - The registry is the truth even when a closed project's files are still in it. That keeps
     too much, never too little.
3. **What Clear deletes.**
   - Each entry directly inside `<folder>/<kind id>/`, files and folders, recursively.
   - Symlinks are removed, never followed.
   - The kind folder itself stays, and nothing above it is touched.
   - In-use and `*.partial.*` checks apply to folder names too (`*.frames`, `*.partial.parts`).
   - A previous folder's size is the sum of its known kind folders only.
4. **The `previous` list.**
   - Leaving any folder adds it, the default included. That's safe, because only kind folders
     are cleared.
   - Choosing a listed folder again takes it off the list.
   - Cache and Render may share a custom folder.
   - A previous folder that's missing at launch shows as "Not found" with Forget only, and
     isn't measured.
5. **Low space.**
   - Only masters are refused under 5 GB. Every other job runs, with the notice.
   - The notice is once per place per session, whichever check finds it, and names that place.
   - An export whose master is refused fails through the export queue's existing failure path,
     with that message.
6. **Free and total space:** measured with `fs2` (`available_space`, `total_space`) on the
   nearest folder that exists, as `export_free_space` does. No mount matching.
7. **Order at launch.**
   - `storage::setup` runs first in `lib.rs`, before `media::setup` and `export::setup`, so their
     sweeps already go through `Storage::dir`.
   - The writable probe of each chosen folder has a 1 s timeout. On timeout or failure, that
     place falls back to the default for the session.
8. **Exports:** Clear skips the notes of running jobs. The exported file goes where the user
   saves it and isn't storage.
9. **Settings from the start screen** shows every section. Sections must work with no project
   open; one that can't must say so in place.

## Left to the builder

- **Exact Rust names inside the module.** Making `ProxyJobs` and the export setup ask
  `Storage::dir` on each use instead of holding a fixed path.
- **Sizes.** How they're computed (a walk per kind, off the main thread), and refreshing the
  section when it opens and after a clear or a change.
- **Copy.** The wording of the notices and refusals, in the house voice.
- **Layout.** The section's layout within the existing Settings window and the kit.
