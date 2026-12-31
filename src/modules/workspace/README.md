# workspace

Which project is open and where it lives: the start screen, saving and autosave, opening, renaming, the recent list. The document itself lives in `project`.

- **Tier:** core
- **Requires:** `project`, `media`, `preview`, `composition`
- **Contributes:** `appOverlays` (`StartScreen`, `RelinkHost`), `relinkKinds` (`workspace.media`: `MediaRelinkRows`), `topBarItems` (`ProjectTitle`, left), keybindings `workspace.save` (Ctrl/Cmd+S), `workspace.save-as` (Ctrl/Cmd+Shift+S), `workspace.open` (Ctrl/Cmd+O), `workspace.home` (Ctrl/Cmd+N)
- **Points it owns:** `startScreenItems` (`workspace.points.ts`, `StartScreenItem { id, order?, component }`): controls in the start screen's header, before Close, each in an `ErrorBoundary`; `settings` puts its gear there. `relinkKinds` (`workspace.points.ts`, `RelinkKind { id, order, component }`): the kinds of file a project keeps by path, read by `RelinkHost`. A kind may give a `note`, shown while it has missing files (media's: files in the same folder are found together). Each `component` draws its missing files, each a `RelinkRow` (exported: name, path as tooltip, optional tag, Locate…), and reports how many there are (`RelinkRowsProps.onCount`); the dialog closes once every kind has reported none. Media is the workspace's own (`MediaRelinkRows`, `useLocateMedia`); `tint` adds LUT files and opens the dialog (`ui.relink`) when one can't be read.
- **API** (`WorkspaceApi`): `session` (`path`, `name`, `status`: `blank`, `saved`, `saving`, `failed`), `ui` (start screen, relink dialog), `recents`, `leave`, `prepareLeave`, `beforeLeave(task)`, `save`, `saveAs`, `rename`, `prepare`, `opened`, `announce`, `folder`, `askOpen`, `askSaveAs`.
- **Files:**
  - `workspace.config.ts`: `workspaceConfig`, the file's format name, extension and versions, default name and folder, autosave and thumbnail times, the start screen's numbers.
  - `logic/format.ts` (the file and its checks), `format.tracks.ts` (the walk over key tracks and their check), `format.paint.ts` (fills of older files) and `format.versions.ts` (which version a document needs): the `.cclip` file, JSON: `{ format, version, appVersion, savedAt, document }`. `decodeProject` checks the shape; the document's rules are checked by `ctx.replace`. A version bump goes here with its upgrade. Version 3 adds `Clip.animation` and `Clip.animationOrigin` (kept as they are: the loose clip schema passes them, and an older file simply has none). Version 4 adds the grade data (`Clip.grade`, `gradeVersions`, `gradeVersion`, `gradeGroup`, `Composition.grade`, `gradeGroups`, `luts`, `stills`, `stillOrder`), also passed by the loose schemas. Version 5 adds motion paths (`paths`, checked: two or more points of numbers, and a whole `delay` from 0), `pathDelay` (whole, from 0) and `Clip.follow` (`repeat` one of the three and whole `laps` from 1 to `projectConfig.path.maxLaps`). Version 7 adds subtitles (`subtitleStyles`, each checked: `color` a marker color, `props` a record, `position` finite `{ x, y }`; `Composition.subtitleStyleOrder`; `Clip.subtitle`, strictly `{ styleId }`). Version 8 adds new keys: a `mix` track, `before`, `after: "offset"`, `wrap`, `bounded`, a `value`, `spring`, `steps` or `curve` ease, a `hold` that jumps before the next key (`at`), or a `bezier` with `x1 > 1` or `x2 < 0`. Version 9 makes a fill one value, a color or a gradient. For any older file `convertPaint` does it on the raw document, before the check: the type, color and gradient of a text or a subtitle style become `fill.paint`, and those of a solid clip or a library solid become `fill`. It takes the one that showed; the other isn't kept. Values equal to the default were never stored, so a missing gradient, or a missing member of a solid's, is the default gradient's of that time (`workspaceConfig.fills.oldGradient`, which must never change). Keys on the color become a `paint` track with the same keys, whose curves now stop at each key's color instead of going past it. Keys on a color that didn't show and keys on the type are dropped with a warning. Then, in a file of any version, a fill `paintSchema` refuses is dropped with a warning, since a gradient without stops throws where it is drawn: the default shows, and a library solid turns black (`withValidFills`). Version 6 adds masks and mattes on clips (`masks`, `maskOrder`, `matte`, checked strictly against `MASK_RANGES`, the same rules as the document: a star's `points` may be fractional, as keys make it, and is rounded where drawn). Version 10 adds `Clip.motion` (In, Out, Loop). A part that `clipMotionSchema` refuses is dropped alone, with a warning (`withValidMotion`). Version 11 adds text animations (`props.animations` of a text clip), kept as they are: `text` doesn't play one it can't read. A project is saved as version 11 only when a text has an animation (`usesTextAnimations`), else as version 10 when a clip has motion (`usesMotion`), else as version 9 when it holds a fill (a text, solid or style with one stored, a library solid, or a `paint` track; `usesPaints`), else as version 8 when a key track anywhere uses the above (`usesNewKeys`), else as version 7 when it has subtitle styles, an order or a marked clip (`usesSubtitles`), else as version 6 when a clip has masks or a matte (`usesMasks`), else as version 5 when it has paths or a follower (`usesPaths`), else as version 4 when it uses grades (`usesGrades`), else as version 3 when a clip has keys, else as version 2, so a project that never used them still opens in an older app; all open here. A transition eased with Spring or Steps doesn't raise the version: only the curves of keys count. Decoding goes over every key track (clips, grade versions, and the volume lines of tracks and masters in mixes A and B; `keyTracks`): keys out of order are sorted, a key without an id of its own gets a new one (of two with one id in a track, the later), a track with no keys is dropped, and one that can't play (`keyTrackSchema` refuses or overflows on it, or a volume line that isn't a `number` track) is dropped with a logged warning. A mix left at its defaults by that is removed, and so is a grade version that isn't an object. It checks every grade (clips, versions, shot groups, compositions and stills) with `gradeSchema` and `validateGrade`: a broken one is dropped with a logged warning, never refusing the file. A clip following a missing path, or one of another composition, stops following (its `follow.*` tracks go too), also with a warning; a clip whose matte names a missing track loses the matte, with a warning.
  - `logic/names.ts`: `isBlank`, `isEmpty`, paths and names. `withExtension(path, extension?)` (exported) adds an extension a save dialog dropped (GTK); `subtitle` uses it for `.srt`. `logic/labels.ts`: `ratioLabel`, `agoLabel`.
  - `workspace.session.ts`: the logic of the API above. `workspace.autosave.ts`: writes 2 s after the last change, 30 s at most during a burst, one at a time. A failed one is told once, with its reason: by the command that asked for it, or as a toast when it ran on its own. New projects go to `Cloudy Clip` in Documents, or in the home folder on a Linux that names no Documents. `workspace.recents.ts`: the list, in `recent.json` in the app data folder. The recent list's thumbnail is a capture shrunk with `@/ui`'s `shrinkDataUrl`.
  - `workspace.ask.ts`: the file pickers. They run outside the bus, which would otherwise wait for a person.
  - `workspace.service.ts`: the native calls. Native side: `src-tauri/src/workspace`: reads and writes project files only (absolute paths ending in `.cclip`), atomically. Its `file_path(raw, extension)` (absolute, that extension in any case) is the path check other modules' native commands share (`tint_read_lut`); project paths go through it too, so `.cclip` is now accepted in any case (`.CCLIP`).
  - `ui/`: `StartScreen`, `NewProjectColumn`, `RecentColumn`, `RecentRow`, `AllProjects`, `ProjectTitle`, `DescriptionField`, `RelinkHost` (the dialog, every kind of `relinkKinds`), `MediaRelinkRows`, `RelinkRow`.
- **Invariants:**
  - The project's name is its file name, so a rename isn't in the document or in undo. Its description is in the document (`ProjectState.description`), so it autosaves, undoes and reaches agents through `project_get_state`, `workspace_get` and `workspace_list_recent`.
  - A project given a name or a description at the start gets its file right away.
  - The file holds the document only. History, selection, playheads, probes and tabs aren't saved; Main opens first.
  - Media stays where it is: the file keeps paths. On open, a file not found at its path is looked for by name next to the project, then marked `missing`. LUT files (`tint`) are kept by path too; one that can't be read is listed in the same dialog.
  - A project with no media, no clips and no description isn't autosaved, so one opened and abandoned leaves no file.
  - Work another module must land in this project before it's left (`sound`: a recording stopped and placed) is a `LeaveTask` added with `beforeLeave`: `finish()` and `blocking()`. `prepareLeave()` finishes every task outside the bus, as top-level commands of their own (undoable, never inside a command that can't be undone); the start screen (`NewProjectColumn`, `RecentRow`), the Open picker, Open recent and window close await it before `workspace.new` / `workspace.open`. Inside those commands, `leave()` refuses with a task's `blocking()` failure (`workspace.recording` while a take is under way), so an agent's `workspace_open` never strands the work. A task that throws is logged and the rest go on. Then pending changes are written. If that fails, opening is refused with `workspace.save_failed`, and closing asks for a second try.
  - A project with no clips opens on Media, any other on Edit. Only the local actor moves the page: an agent's `workspace_open` leaves the user where they are.
  - At launch the start screen covers the whole window; the editor mounts behind it, and closing it (Esc, Close) shows the empty project. While it shows, it holds focus and keeps keys from the editor behind it (Esc closes it). The recent list is read in `setup`, before the first paint, and which of its files are gone is waited for up to 300 ms (a path on an offline drive can take the OS timeout).
  - The start screen closes when an empty project gets content, so an agent's work isn't hidden behind it.
  - New, open, save, save as and rename can't be undone but do change the project, so their tools set `writes`: an agent on view only is refused.
- **Not yet:** opening a file from the OS, several windows, deleting project files.

| Command                    | MCP tool                    | Notes                                                                               |
| -------------------------- | --------------------------- | ----------------------------------------------------------------------------------- |
| `workspace.new`            | `workspace_new`             | Saves first, then an empty document. Clears history. Optional `name`, `description` |
| `workspace.open`           | `workspace_open`            | Saves first. Clears history. Returns the `missing` files                            |
| `workspace.save`           | `workspace_save`            | Writes now, even a blank project                                                    |
| `workspace.saveAs`         | `workspace_save_as`         | Autosave follows the new file                                                       |
| `workspace.rename`         | `workspace_rename`          | Renames the file. `workspace.name_taken`, `bad_name`                                |
| `workspace.setDescription` | `workspace_set_description` | Undoable. Empty text removes it                                                     |
| `workspace.listRecent`     | `workspace_list_recent`     |                                                                                     |
| —                          | `workspace_get`             | Path, name, status                                                                  |
| `workspace.showStart`      | —                           | The start screen                                                                    |
| `workspace.askOpen`        | —                           | The file picker: a person's                                                         |
| `workspace.askSaveAs`      | —                           | The file picker: a person's                                                         |

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Workspace module: which project is open and where it lives.
workspace.ask.ts  # The file pickers.
workspace.autosave.ts  # Writes the document after changes settle, one write at a time.
workspace.commands.ts  # newProject: Starts an empty project. Also openProject, setDescription, saveProject, saveProjectAs, renameProject, listRecent, showStart, askOpen, +2.
workspace.config.ts  # The numbers and names of the project file, saving, and the start screen.
workspace.mcp.ts  # MCP tools.
workspace.module.ts  # The open project: the start screen, saving, opening, the recent list.
workspace.points.ts  # relinkKinds: Kinds of file a project keeps by path, listed in the relink dialog. Also startScreenItems.
workspace.recents.ts  # Creates the recent list of one kernel.
workspace.ref.ts  # Handle of the workspace module: pass it to `require` / `useModule`.
workspace.service.ts  # readProject: Text of a project file. Also writeProject, renameProject, uniquePath, existing, readRecents, writeRecents, appVersion, onWindowClose.
workspace.session.ts  # The open project: where it lives, saving it, and what opening another takes.
workspace.types.ts  # Types: SaveStatus, WorkspaceSession, StartView, WorkspaceUi, RelinkRowsProps, RelinkKind, StartScreenItem, RecentProject, +11.
logic/
  format.paint.ts  # The fills of a file: those from before version 9 become one value, and broken ones are dropped.
  format.tracks.ts  # keyTracks: Every place a key track is stored, as what holds it and under which name: clips, stored grade versions, and the volume lines of tracks and masters in… Also withValidTracks.
  format.ts  # encodeProject: The text of a project file, as the oldest version that holds all the document uses (`versionOf`), so a project that never used something opens in an… Also decodeProject.
  format.versions.ts  # The oldest version that holds all the document uses, so an app from before the rest opens it.
  labels.ts  # ratioLabel: A size as a ratio: `9:16`. Also agoLabel.
  names.ts  # isBlank: Whether nothing was brought into the project, so it isn't worth a file. Also isEmpty, projectName, siblingPath, withExtension, isValidName.
ui/
  AllProjects.tsx  # Every project opened here, with search.
  DescriptionField.tsx  # What the project is about.
  MediaRelinkRows.tsx  # The media an opened project couldn't find, each with Locate.
  NewProjectColumn.tsx  # Starts a project from what it's for: each purpose is a recommended size.
  ProjectTitle.tsx  # The project's name and whether it's saved, opening the file actions.
  RecentColumn.tsx  # The latest projects, and the ways to the others.
  RecentRow.tsx  # One project of the list: press to open.
  RelinkHost.tsx  # The files an opened project couldn't find, of every kind in `relinkKinds`.
  RelinkRow.tsx  # One missing file in the relink dialog: its name and a Locate… button.
  StartScreen.tsx  # The start screen, over the whole window: new project on the left, recent ones on the right, or all of them.
  index.ts  # What this folder exports.
```

<!-- file-tree:end -->
