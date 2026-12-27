# marker

Bookmarks on a composition's timeline: small colored flags in the ruler, each with an optional note. Press M to drop one at the playhead (also while playing), Shift+M and Ctrl+Shift+M to jump to the next and previous one. Clips, trims and the ruler scrub snap to them, so cuts land on a beat tapped in while the music plays. Agents read and write the same markers: a note like "make this punchier" tells an agent what to do where, and an agent can leave markers for the user to review.

- **Tier:** feature
- **Requires:** `project`, `timeline`, `preview`
- **Contributes:** keybindings `marker.add` (M), `marker.next` (Shift+M), `marker.previous` (Ctrl/Cmd+Shift+M); `timelineSnapTargets` `marker.times`; `timelineOverlays` `marker.flags` (scopes `["all", "sound"]`: a marker dropped with M on the Sound page shows there too; each flag head sits in the row `timeline`'s `useFlagRow()` gives: the ruler on Edit, the marks row under it on Sound, its line down the lanes either way); `timelineMenuItems` `marker.menu` (Add marker here, where you right-clicked a lane; Add marker at playhead); `clipActions` `marker.clipMenu` (Add marker at playhead, in the timing group)
- **Points it owns:** —
- **API** (`useModule(markerRef)`): `ui`, the view state: `lastColor` (what a new marker takes) and `editing` (the marker whose editor is open)
- **Files:**
  - `marker.commands.ts`: the commands below. Markers live in the document (`ProjectState.markers`, one record each, so the user's and an agent's markers undo on their own). `project` declares the type and validates that a marker's composition exists; `composition` deletes and copies a composition's markers with it.
  - `marker.menu.ts`: the right-click entries of the timeline and of clips.
  - `marker.keys.ts`: the keybindings. The jumps resolve to `preview.seek`.
  - `logic/markers.ts`: next/previous (the colors' hex values, `MARKER_HEX`, live in `project`), frame flooring.
  - `ui/`: `MarkerFlags` (the overlay), `MarkerFlag` (one flag, its sticky head placed with `useFlagRow()`: click seeks, drag moves, double-click edits, right-click removes), `flag.gesture.ts`, `MarkerEditor` (note and color).
- **Invariants:** a marker added at the playhead lands on the start of the frame the playhead shows. A marker may sit past the composition's end; it is kept and drawn. Markers stay put when clips ripple. Two markers may share a time; next/previous step past it.
- **Not yet:** range markers, markers on clips or media, a marker list, exporting markers as chapters.
- **Why a record:** markers live in `ProjectState.markers`, keyed by id, not in an array on the composition: history treats an array as one field, so an agent couldn't undo its marker after the user added another.

| Command         | MCP tool        | Notes                                                                                            |
| --------------- | --------------- | ------------------------------------------------------------------------------------------------ |
| `marker.add`    | `marker_add`    | Defaults: your open composition, your playhead, empty note, blue. `marker.composition_not_found` |
| `marker.update` | `marker_update` | Time, note or color; at least one. `marker.not_found`, `marker.nothing`                          |
| `marker.remove` | `marker_remove` | Many ids in one step; all or none. `marker.not_found`                                            |
| —               | `marker_list`   | Markers of a composition (yours open by default), by time: `{ id, time, note, color }`           |

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # What this folder exports.
marker.commands.ts  # addMarker: Adds a marker: by default at your playhead, on your open composition. Also updateMarker, removeMarker, markerCommands.
marker.keys.ts  # M adds a marker at the playhead; Shift+M and Ctrl+Shift+M jump to the next and previous one.
marker.mcp.ts  # Agents read and edit markers with the same commands as the user.
marker.menu.ts  # "Add marker here" (where the timeline was right-clicked) and "Add marker at playhead" (M), in the timeline's menu and in a clip's, so markers can be…
marker.module.ts  # Markers: bookmarks on a composition's timeline, for the user and agents alike.
marker.ref.ts  # Handle of the marker module: pass it to `require` / `useModule`.
marker.store.ts  # The marker view state of one kernel: blue first, no editor open.
marker.types.ts  # Types: MarkerUiState, MarkerApi.
logic/
  markers.ts  # nextMarkerTime: The first marker time after `time`, or null. Also previousMarkerTime, floorToFrame.
ui/
  MarkerEditor.tsx  # A marker's note and color.
  MarkerFlag.tsx  # One marker: a flag in the row the timeline gives flags (`useFlagRow`: the ruler, or the marks row on the Sound page) and a faint line down the lanes.
  MarkerFlags.tsx  # The open composition's markers, as flags in the ruler.
  flag.gesture.ts  # Dragging a marker's flag: `place` moves it through the DOM on every move (snapped to `candidates` within `threshold`, else to the frame), and `commit…
  index.ts  # What this folder exports.
```

<!-- file-tree:end -->
