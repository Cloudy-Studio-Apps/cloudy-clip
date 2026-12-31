# composition

What a timeline is. A composition is a size, a frame rate, a background, a length and its own tracks and clips; the timeline panel is a window on one of them. The data lives in `project`; this module owns the commands and tools that change it.

- **Tier:** core
- **Requires:** `project`, `element`, `media`, `timeline`
- **Contributes:** element `composition` (`composition.element.ts`: `picture: { fit: "contain", source: "composition" }`, sits on video and audio tracks); `librarySections` (`CompositionSection`), `timelineTabs` (`CompositionTabs`, `scopes: ["all", "sound"]`), `timelineOverlays` (`EmptyStart`, `EndMarker`), `timelineMenuItems` (Composition Settings, Extend to fit), `timelineDropHandlers` (`composition.drop.ts`), `clipActions` (double-click opens the original; right-click Group into composition, Make unique), `appOverlays` (`CompositionDialogHost`)
- **Points it owns:** —
- **API** (`CompositionApi`): `ui` (open dialog and selected tile, not in history), `openNew`, `openSettings(id)`, `closeDialog`, `select(id)`, `cancelWaiting`, `landPending`.
- **Files:**
  - `composition.commands.ts`: the list of commands below, from `composition.create.commands.ts`, `composition.settings.commands.ts`, `composition.library.commands.ts`, `composition.place.command.ts`, `composition.unique.command.ts`, `composition.group.command.ts`. `composition.guards.ts`: `checkFormat`, `checkLength` (`composition.too_short`), input schemas.
  - `composition.presets.ts`: `COMPOSITION_PRESETS`, `FPS_OPTIONS`.
  - `composition.drop.ts`: drops. A composition is placed, or just opens with nothing open. With nothing open, with compositions around, Main opens and the drop goes on; a video waits for its metadata outside the bus (`WaitingDrop`, Escape cancels), then runs `composition.createFromMedia`; audio and elements go through the dialog and land on confirm.
  - `composition.store.ts`: `createCompositionUi()`. `logic/timecode.ts`: `formatLength`, `parseLength` (`mm:ss:ff`).
  - `ui/`: `CompositionDialog` (New Composition and Composition Settings share one form), `CompositionTile`, `CompositionSection`, `CompositionTabs`, `EmptyStart`, `EndMarker` with `end.gesture.ts` (only its handle in the ruler takes the pointer: the line sits on the last clip's edge, where drops and trims aim; moves through the DOM, one `setSettings` on release).
  - `logic/group.ts`: `planGroup(state, clipIds)`, pure. `logic/resize.ts`: `scaleTransform(transform, fit, before, after)`, `scaleSpace(space, before, after)` and `scaleKeys(animation, factors)` (the keys of each path in `factors`, curves included, through `scaleTrack`: `pictureFactors` for `transform.x`, `transform.y`, `transform.scale` and `space.depth`, `depthFactors` for depth alone; `setSettings` writes them with the static values, also for a clip with none). A card's depth scales by the height's factor (`after.height / before.height`) on every clip that has it, also a picture that follows the frame: the viewer's distance is a share of the height, so the card shows as large as before at any aspect.
  - `logic/clone.ts`: `cloneComposition(draft, id, name)`: new ids, links remapped, placed compositions stay shared. Groups (`CompositionMix.buses`, in both mixes) get new ids, and each copied track's `busId` and each duck's `listensTo` follow the copies.
- **Motion paths:** a composition's paths (`ProjectState.paths`) go with it: delete removes them; duplicate and Make unique (`logic/clone.ts`) copy every one and point the copied followers at the copies; group copies each path its moved followers use into the new composition (`copyFollowedPaths`, `project`), so they keep following; `resize: "scale"` scales the points like X/Y (`scalePath`).
- **Subtitle styles:** duplicate and Make unique (`logic/clone.ts`) copy every style of the composition (unused ones too, in `subtitleStyleOrder`) and point the copied cues at the copies; a cue moved by group gets its style copied by the project's settle. `resize: "scale"` scales each style's `position` of the composition as a text clip's X/Y (`scaleTransform`, fit `none`), so cues that followed it still do.
- **Masks and mattes:** duplicate and Make unique point a copied clip's `matte.trackId` at the copied track. Group does the same for a moved clip whose matte track moves too; when that track stays behind the clip loses its matte, and `composition.group` returns its id in `droppedMattes` (the clip menu shows an info notice). `resize: "scale"` scales masks with `scaleMasks` by the smaller of the two factors (every value held to its range) for a fitted picture or one that follows the frame; a natural-size picture (`fit: "none"`: text, stickers, a sized solid) leaves its masks as they are, since its scaled transform already carries them.
- **Grouping and keys:** `composition.group` cuts a neighbour left beside the placement (`trimToSpan`); when that cuts its start, the clip's `animationOrigin` moves with it so its keys stay on the picture, and its `sourceIn` moves by the file time the cut part played (`filePlayed`), so a sped-up or ramped clip stays in sync (a reversed one keeps its `sourceIn`, as a trim does).
- **Placements:** a clip with `compositionRef`, in a linked picture and sound pair (both always: placements are live). Trim is limited by the composition's length. `project`'s `settle` shortens placements when the original shrinks.

| Command                       | MCP tool                        | Notes                                                                                                                   |
| ----------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `composition.create`          | `composition_create`            | Creates the two tracks; the first composition becomes Main; opens it                                                    |
| `composition.createFromMedia` | `composition_create_from_media` | One undo step. Refuses `media.not_ready`, `composition.no_picture`                                                      |
| `composition.setSettings`     | `composition_set_settings`      | `background` must be `#rrggbb`; a `duration` alone turns Extend to fit off; `resize: "scale"` keeps clips in proportion |
| `composition.setMain`         | `composition_set_main`          |                                                                                                                         |
| `composition.duplicate`       | `composition_duplicate`         | Copies markers, paths and subtitle styles too. Compositions placed inside stay shared                                   |
| `composition.delete`          | `composition_delete`            | Deletes its markers and paths too. Refuses `composition.in_use`, `composition.main`                                     |
| `composition.extendToFit`     | `composition_extend_to_fit`     | One-time fit                                                                                                            |
| `composition.open`            | `composition_open`              | Not undoable. Sets the caller's own open composition, never the user's                                                  |
| `composition.closeTab`        | —                               | Not undoable. The user's tabs                                                                                           |

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
composition.commands.ts  # Commands.
composition.create.commands.ts  # createComposition: Creates a composition with one video and one audio track. Also createFromMedia.
composition.drop.ts  # What a drop on a timeline does when no composition can take it: an item with a picture starts one, anything else asks through the dialog, and with co…
composition.element.ts  # A composition placed on a timeline: a live mirror of it.
composition.group.command.ts  # Puts clips into a new composition, and a placement of it where they were.
composition.guards.ts  # formatInput: Input schema of a composition's output format. Also checkLength, checkFormat, compositionId, settings.
composition.library.commands.ts  # duplicateComposition: Copies a composition. Also deleteComposition, openComposition, closeTab.
composition.mcp.ts  # Agents create and set up compositions with the same commands as the user.
composition.module.ts  # Compositions: their commands and tools, the dialog, the Library section and the tabs.
composition.place.command.ts  # Places a composition as a clip: a picture and a linked sound clip, always both, because placements are live and sound added inside later must be hear…
composition.presets.ts  # COMPOSITION_PRESETS: Formats offered in the dialog. Also FPS_OPTIONS.
composition.ref.ts  # Handle of the composition module: pass it to `require` / `useModule`.
composition.settings.commands.ts  # setSettings: Changes a composition's name, format, background or length. Also setMain, extendToFitOnce.
composition.store.ts  # The composition UI of one kernel: which dialog is open, which tile is selected.
composition.types.ts  # Types: CompositionPresetId, CompositionPreset, GroupSpan, GroupPlan, CompositionDialogState, CompositionUiState, DropDeps, CompositionApi.
composition.unique.command.ts  # Gives one placement its own copy of the composition.
index.ts  # Composition module: what a timeline is.
logic/
  clone.ts  # cloneComposition: Copies a composition with its tracks, clips, junctions, markers, motion paths and subtitle styles under new ids. Also copyName.
  group.ts  # What grouping `clipIds` (and their linked clips) means: the span they cover, the top tracks the placement goes on, and the junctions that cross the e…
  resize.ts  # depthFactors: What a resize multiplies every card's depth by: the height's ratio, since the viewer's distance is a share of the height. Also pictureFactors, scaleTransform, scaleSpace, scaleKeys.
  timecode.ts  # formatLength: A length as `mm:ss:ff`, in frames of `fps`. Also parseLength.
ui/
  CompositionDialog.tsx  # Shows the dialog the module's UI state asks for.
  CompositionSection.tsx  # The Library's compositions, above the files.
  CompositionTabs.tsx  # The open compositions, above the timeline.
  CompositionTile.tsx  # One composition in the Library.
  EmptyStart.tsx  # What the timeline says with nothing open: the two ways to begin.
  EndMarker.tsx  # Where the open composition ends: a line with a handle in the ruler, and everything past it dimmed.
  WaitingDrop.tsx  # The chip while a dropped file is read.
  end.gesture.ts  # Dragging the end marker: `place` moves it through the DOM on every move, and `commit` gets the one length on release, so it is one undo step.
  index.ts  # What this folder exports.
```

<!-- file-tree:end -->
