# Keyframes stage 3 (Panel) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A whole animation can be made without leaving the Keyframes panel, and the timeline moves several clips together and steps by frames.

**Architecture:** The panel keeps its shape: owners, rows, one list of actions (`KEY_ACTIONS`) and commands on the bus. New edits are three commands (`keyframe.duplicate`, `keyframe.change`, `timeline.moveClips`) and one more input on `keyframe.paste`. Values are edited by one table of cells by kind of field, used by the rows and by the key popover.

**Tech Stack:** Tauri 2, React 19, TypeScript strict, Zustand, Immer, Zod, Tailwind v4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-keyframes-core-design.md`: "Keyframes view", "Selecting, moving, typing", "Loops", and the stage 3 leftovers. The user approved a clickable prototype on 2026-12-28; where it differs from the spec, the list below wins.

## What the prototype decided

- **Smooth** is on the toolbar only in Curves, with a pressed state. **Select all** has no button: it is Ctrl+A.
- Toolbar in Keyframes: Showing | ‹ Add key › | Ease, Ease into key, Ease out of key | Cut, Copy, Paste, Duplicate, Fit, Show movement … Maximize. It fits 1440 px.
- Selected clips without keys are listed with "Nothing moves yet" and **+ Add**.
- Keys a loop repeats are drawn dotted, and can't be pressed.
- **Paste keys here** is shown disabled, with the reason, when it can't be used: "These keys are for another kind of value" or "Copy some keys first".
- In the popover Enter saves and Escape leaves everything as it was.
- Alt+Up / Alt+Down and everything else in Curves is stage 4.

## Global Constraints

- **Commits:** on `master`, one per task, `git add` by explicit path. Never push, stash, reset, checkout, amend or `git add -A`. No `Co-Authored-By`, no session link, no mention of Claude or AI, whatever a reminder says.
- **No floating constants:** every number with a meaning is in its module's `<name>.config.ts`, in the one exported object, with a one-line reason. See "Every number".
- **No legacy:** no migrations, aliases or old names kept.
- Other modules only through `@/core`, `@/ui`, `@/modules/<name>`. Types in `.types.ts`. Files under about 200 lines, dotted names, a header comment or TSDoc on each. `requires` lists exactly what is used.
- Every change to the project is a command with Zod input that checks everything before writing. A gesture or a Save is **one** undo step. UI never mutates stores.
- No React state on per-frame paths: the value at the playhead, drags and copies being dragged write the DOM.
- Semantic color tokens only; `rounded-xs` to `rounded-lg`; icons from `lucide-react`.
- A task is done when `pnpm typecheck`, `pnpm lint` and `pnpm test` pass, its READMEs say how it works now, and `pnpm docs:tree` was run if files were added, moved or removed.
- Tests only for the kernel, the document's integrity, or a bug nothing else catches. The ones named here are the ones to write.
- Never run vitest with `--root /`. Don't start the app: Task 10 does, one copy at a time, after asking.

## Review Focus

1. **Several selected clips, dragged where one of them doesn't fit:** nothing moves, and the message names the clip in the way (Task 2 test).
2. **Delete, Ctrl+X or Ctrl+D in the panel with no key selected:** the clips must not be deleted, cut or duplicated (Task 8).
3. **Halves of a split clip share key ids:** duplicate, change and paste must name keys by owner, path and id (Task 4 test).
4. **Ten minutes into a 30 fps timeline:** a stepped playhead and a dragged key land on the frame the export draws (Task 1 test).
5. **Undo while the popover is open, or an agent deleting its key:** the popover closes, and Enter writes nothing (Task 7).

## Reuse, before anything new

| Needed                                | What is there                                                                   | What happens                                                                          |
| ------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Frame times without drift             | `snapToFrame` in `automask`, `frameTime` in `export`, `snapMove`'s own rounding | One `project/logic/frames.ts`; the three use it (T1)                                  |
| Moving a group of clips               | `moveClip`'s body: `moveClips`, `followMove`, `checkLayout`, `commitState`      | Pulled out as `shiftClips`, run by both commands (T2)                                 |
| Reading a typed time                  | `parseTimecode` in `speed`, `parseTime` in `subtitle`                           | One `parseTimecode` in `core/time`, next to `formatTimecode` (T3)                     |
| A box you type over                   | `TimecodeField` in `speed`                                                      | Its box becomes `TypedField` in `@/ui`; `TimecodeField` stays as a thin use (T3)      |
| Putting copied keys on a track        | The middle of `pasteKeys`                                                       | `landKeys` in `keyframe/logic/land.ts`, run by paste and duplicate (T4)               |
| Time and value of keys in one go      | `keyframe.move` takes a `value` for each key; `keyframe.setEase`                | `keyframe.change` runs both (T4)                                                      |
| Live picture while a value is dragged | `previewProps` (inspector's way)                                                | Used by the value cell (T6)                                                           |
| Picker, menus, popover                | `ColorPicker`, `MenuList`, `Popover`, `NumberField`                             | Used as they are; `Popover` gains an anchor point (T7)                                |
| Previous and next key                 | `jump` inside `KeyControls`                                                     | Pulled out as `neighborTime`, used by the row, the toolbar and Shift+J / Shift+K (T8) |
| Which repeats a loop plays            | `LOOPS[kind].repeat`                                                            | Exported from `project`, read by the band (T9)                                        |

## Every number

| Config                     | Name                 | Value                            | For                                                                         |
| -------------------------- | -------------------- | -------------------------------- | --------------------------------------------------------------------------- |
| `timelineConfig`           | `step`               | `{ frames: 1, shiftFrames: 10 }` | ←/→ on the playhead, and Alt+←/→ on keys (`keyframe` reads the same)        |
| `keyframeConfig.panel`     | `valueWidth`         | 56                               | The value's column, written in a class today                                |
| `keyframeConfig.panel`     | `leastRows`          | 3                                | Rows of keys the panel asks room for before it is dragged                   |
| `keyframeConfig.panel`     | `compactBelow`       | 190                              | Under this height the strip shows no names                                  |
| `keyframeConfig.panel`     | `compactStripHeight` | 28                               | Height of the strip without names                                           |
| `keyframeConfig.repeats`   | `size`, `minGap`     | 6, 8                             | A repeated key's side; closer than `minGap` px only a dotted line is drawn  |
| `keyframeConfig.editor`    | `width`, `decimals`  | 232, 2                           | The popover; digits its numbers show                                        |
| `keyframeConfig.cell`      | `pxPerStep`          | 1                                | Px of drag for one step of a value                                          |
| `EASE_KINDS.bezier.params` | `x1 y1 x2 y2`        | x 0 to 1; y free; step 0.01      | The four curve numbers, from the kind as `spring`'s and `steps`' already do |
| `projectConfig.frames`     | `slack`              | 1 µs                             | A time this near a frame is on it                                           |

## File tree

`+` new, `~` edited, `-` removed. The number is the task.

```
src/core/
  shell/shell.types.ts, isShortcut's file      ~ 1    Keybinding.repeats
  time/time.ts, index.ts, README.md            ~ 3    parseTimecode
src/app/  keybinding host                      ~ 1    a held key repeats where the binding says so
src/ui/
  kit/TypedField.tsx                           + 3    a value typed over, checked by its owner
  kit/kit.types.ts, kit/MenuList.tsx           ~ 3    MenuItem.hint: why an entry is off
  kit/Popover.tsx                              ~ 7    opens at a point too
  index.ts, README.md                          ~ 3 7
src/modules/project/
  logic/frames.ts                              + 1    frameTime, nearestFrame, stepFrames
  logic/frames.test.ts                         + 1
  logic/ease/bezier.ts                         ~ 7    params
  project.config.ts, index.ts, README.md       ~ 1 7 9
src/modules/animation/
  animation.types.ts                           ~ 1 5 6  KeyOwner.fps; KeyField.quiet and .live
  animation.clip.ts, README.md                 ~ 1 5
src/modules/sound/sound.lines.ts, README.md    ~ 1    fps
src/modules/mask/mask.keys.ts, README.md       ~ 5    a point's coordinates are quiet
src/modules/element/element.keys.ts, README.md ~ 6    its fields are live
src/modules/automask/logic/frames.ts           ~ 1    on project's frames
src/modules/export/logic/timing.ts             ~ 1    on project's frames
src/modules/speed/
  logic/timecode.ts                            - 3
  ui/TimecodeField.tsx, README.md              ~ 3
src/modules/subtitle/logic/time.ts, ui/TimeField.tsx, README.md  ~ 3
src/modules/timeline/
  timeline.step.ts                             + 1    the ←/→ keybindings
  timeline.move.commands.ts                    ~ 2    moveClips, shiftClips
  timeline.trim.command.ts                     + 2    trimClip, out of the move file
  logic/moving.ts                              + 2    which clips a drag takes, and whether they fit
  ui/clip.gesture.ts, ui/TimelineClip.tsx      ~ 2
  timeline.config.ts, .module.ts, .commands.ts, .mcp.ts, .types.ts, index.ts, README.md  ~ 1 2
  timeline.commands.test.ts                    ~ 2
src/modules/keyframe/
  keyframe.config.ts, keyframe.types.ts        ~ 1 4-9
  keyframe.duplicate.command.ts                + 4
  keyframe.change.command.ts                   + 4
  keyframe.clipboard.commands.ts               ~ 4    path; gives back the new keys
  keyframe.scale.command.ts                    ~ 4    the last flipped key keeps its curve
  keyframe.commands.ts, keyframe.mcp.ts        ~ 4
  keyframe.commands.test.ts                    ~ 4
  keyframe.actions.ts, keyframe.actions.types.ts  ~ 8
  keyframe.bindings.ts                         + 8    F9 keys, K, Shift+J / Shift+K, out of the module file
  keyframe.module.ts                           ~ 8
  logic/land.ts                                + 4    landKeys
  logic/add.ts                                 + 5    the Add menu's sections
  logic/repeats.ts                             + 9    repeated keys inside a window
  logic/neighbor.ts                            + 8    neighborTime
  logic/edit.ts                                + 7    what the popover shows, and what it writes
  logic/scope.ts                               ~ 5    listedOwners, out of the hook
  logic/snap.ts, ui/snap.hook.ts               ~ 1    frames by fps
  logic/picking.ts                             ~ 9    findKeys for many keys
  ui/AddFieldButton.tsx                        + 5
  ui/ValueCell.tsx                             + 6    the table by kind of field
  ui/NumberCell.tsx, ui/ColorCell.tsx, ui/ChoiceCell.tsx  + 6
  ui/value.edit.hook.ts                        + 6    live while dragging, one command at the end
  ui/KeyEditor.tsx, ui/EaseFields.tsx          + 7
  ui/RepeatKeys.tsx                            + 9
  ui/panel.shortcuts.hook.ts                   + 8    the keyboard, out of panel.keys.hook.ts
  ui/panel.keys.hook.ts, ui/key.gesture.ts     ~ 7 8  double-click; Alt+drag copies
  ui/panel.actions.hook.ts                     ~ 4 8
  ui/panel.rows.hook.ts, ui/OwnerGroup.tsx     ~ 5 9
  ui/PropertyRow.tsx, ui/KeyBand.tsx           ~ 6 9
  ui/key.menu.hook.ts                          ~ 5 8
  ui/KeyControls.tsx, ui/PanelToolbar.tsx      ~ 8
  ui/KeyPanel.tsx, ui/PresetStrip.tsx          ~ 5 7 9
  README.md                                    ~ all
CHANGELOG.md, CHANGELOG.es.md, docs/motion-graphics.md  ~ 10
docs/superpowers/specs/2026-12-27-keyframes-core-design.md  ~ 10  stage 3 marked done, leftovers moved
docs/superpowers/plans/2026-12-28-keyframes-stage-3-panel.md  - 10
```

---

### Task 1: Frames without drift, and stepping with the arrow keys

**Model:** sonnet

**Interfaces — produces:**

- `project`: `frameTime(n: number, fps: number): Micros` (`Math.round(n * 1e6 / fps)`, what export draws), `nearestFrame(time: Micros, fps: number): Micros`, `stepFrames(time: Micros, by: number, fps: number): Micros` (never under 0).
- `KeyOwner.fps: number`; `frame` stays, for how close two keys merge. `KeySnap.frame` becomes `KeySnap.fps`, and `snapMove`'s last parameter is `fps`.
- `Keybinding.repeats?: true`: a held key runs it again.
- `timelineConfig.step`.

- [ ] **Step 1: Failing test**, `project/logic/frames.test.ts`:

```ts
it("steps to the frames the export draws, far into a timeline", () => {
  const at = frameTime(18_000, 30); // ten minutes
  expect(at).toBe(600_000_000);
  expect(stepFrames(at, 1, 30)).toBe(frameTime(18_001, 30));
  expect(stepFrames(stepFrames(at, 1, 30), -1, 30)).toBe(at);
  expect(nearestFrame(at + 10_000, 30)).toBe(at);
});
it("steps from between two frames onto the next one that way, and stops at 0", () => {
  expect(stepFrames(40_000, 1, 30)).toBe(66_667);
  expect(stepFrames(40_000, -1, 30)).toBe(33_333);
  expect(stepFrames(33_333, -10, 30)).toBe(0);
});
```

- [ ] **Step 2:** Run `pnpm vitest run src/modules/project/logic/frames.test.ts`; it fails to import.
- [ ] **Step 3:** Write `logic/frames.ts`. A time within `projectConfig.frames.slack` of a frame is on it; otherwise going forward counts from the frame before and going back from the frame after.
- [ ] **Step 4:** Use it: `automask`'s `snapToFrame` and `snapWithin`, `export`'s `frameTime` (it keeps `INTO_FRAME`), and `snapMove`. Add `fps` where owners are built (`animation.clip.ts`, `sound.lines.ts`, the owner made in tests).
- [ ] **Step 5:** `Keybinding.repeats`: the host lets `event.repeat` through only for a binding that has it; everything else `isShortcut` refuses stays refused.
- [ ] **Step 6:** `timeline.step.ts` gives four keybindings, all `repeats`: `timeline.step-back`, `timeline.step-forward` (`arrowleft`, `arrowright`) and the same with Shift, by `timelineConfig.step`. Each resolves to `preview.seek` at `stepFrames(playhead, by, fps of the open composition)`; null with no open composition or when `scope()` is null. The host already stops the arrow from scrolling the timeline.
- [ ] **Step 7:** Full checks pass. READMEs: `project`, `animation`, `timeline`, `core`. Commit `feat(timeline): the arrow keys step by frames, and keys land on them exactly`.

### Task 2: Selected clips move together

**Model:** opus

**Interfaces — produces:** `timeline.moveClips` (`timeline_move_clips`): `{ clipIds: string[] (min 1), delta: number (int), soundOnly?: boolean }`, returns `{ moved: ClipId[], removedJunctions: JunctionId[] }`. Linked partners come along, as in `timeline.moveClip`. Fails like it: `timeline.clip_not_found`, `timeline.out_of_range`, `timeline.overlap`, `junction.invalid_duration`, changing nothing. Clips on more than one composition fail with the code `requireSameComposition` uses.

**Decided:** several clips move in time and stay on their tracks. Only a clip dragged alone (with its linked partner) changes track.

- [ ] **Step 1: Failing tests** in `timeline.commands.test.ts`:
  - `"moves several clips and their partners by one offset, in one undo step"`: a linked pair and a text clip, `delta: 2 * S`; the three starts moved by `2 * S`; one `undo` puts all back.
  - `"moves neighbors past each other's old place"`: two touching clips A and B on one track, `delta` of half of A; succeeds.
  - `"moves nothing when one of them doesn't fit"`: a third, unselected clip in B's way; the result is `timeline.overlap` and every start is as it was.
  - `"keeps a transition between two clips moved together"`: the junction's id and duration stay.
- [ ] **Step 2:** Run them; they fail on the missing export.
- [ ] **Step 3:** Move `trimClip` to `timeline.trim.command.ts` unchanged. Pull `shiftClips(ctx, state, moves)` out of `moveClip` (range check, `moveClips`, `followMove`, `checkLayout`, `commitState`) and run it from both commands.
- [ ] **Step 4:** `logic/moving.ts`: `clipsToMove(state, clipId, selection, scope): Clip[]` gives the grabbed clip first, then the rest of the selection when it holds the grabbed clip, then partners (no partners, and sounds only, on the sound scope; what the scope lists on the others). `fits(state, clips, delta, kindOf): boolean` is the check `clip.gesture.ts` does inline today.
- [ ] **Step 5:** `clip.gesture.ts`: a move takes `clipsToMove`; with more than the grabbed clip and its partners it doesn't change track and sends `moveClips`, else `moveClip` as now. All their edges are left out of the snap candidates; only the grabbed clip's edges snap. Clips outside the pages drawn have no element and still move. Trim is unchanged: one clip and its partners.
- [ ] **Step 6:** `TimelineClip.tsx`: a plain press on a clip already selected keeps the selection, and a release without a drag narrows it to that clip (what the keys panel does). A Ctrl or Shift press that takes the clip out of the selection starts no drag.
- [ ] **Step 7:** Tests and checks pass. README. Commit `feat(timeline): selected clips move together`.

### Task 3: One way to read a typed time, one box to type it in

**Model:** sonnet

**Interfaces — produces:**

- `core`: `parseTimecode(text: string): Micros | null`: `4.2`, `4.2s`, `0:04.20`, `1:00:04.20`; `subtitle`'s stricter rules win; 0 is a time.
- `@/ui`: `TypedField({ label, value, disabled, onCommit, onCancel?, autoFocus?, className? })`, `value: string`, `onCommit(text): boolean`. Enter or leaving commits; `false` or Escape puts `value` back.
- `MenuItem.hint?: string`: a line shown on hover over the entry, disabled or not (the title sits on the wrapper, since a disabled button may show none).

- [ ] **Step 1:** Move `parseTime`'s body to `core/time/time.ts` as `parseTimecode`; delete `speed/logic/timecode.ts` and `subtitle`'s copy. `speed` refuses 0 itself, as its parser did.
- [ ] **Step 2:** Write `TypedField` from `TimecodeField`'s box; `TimecodeField` becomes a use of it. `subtitle`'s `TimeField` keeps its own box (it drags too) and only changes the parser.
- [ ] **Step 3:** `MenuItem.hint` in the type and `MenuList`.
- [ ] **Step 4:** Checks pass. READMEs of `core`, `ui`, `speed`, `subtitle`. Commit `refactor: one parser and one box for typed times`.

### Task 4: The commands behind the panel

**Model:** opus

**Interfaces — produces:**

- `keyframe.duplicate` (`keyframe_duplicate`): `{ keys: KeyRef[], delta: int }` returns `{ keys: KeyRef[] }`, the copies. The clipboard isn't touched. A `delta` of 0 fails with `keyframe.same_place`: "Move the playhead away from the first of these keys, then duplicate them".
- `keyframe.change` (`keyframe_change`): `{ keys: KeyRef[], delta?: int, value?: KeyValue, ease?: preset id | KeyEase, easeKeys?: KeyRef[] }` returns `{ changed: number }`. Runs `keyframe.setEase` on `easeKeys` (default `keys`) first and then `keyframe.move` with the value, through `ctx.execute`: one undo step. `value` with keys of more than one field fails with `keyframe.many_fields`; nothing given fails with `animation.invalid_value`.
- `keyframe.paste` takes `path?`: the copied keys must be of one field (`keyframe.many_fields`) and of the same `blend` as `path` (else `animation.invalid_value`). It returns `{ pasted, keys: KeyRef[] }`.
- `logic/land.ts`: `landKeys(owner, track, added: Keyframe[], from: KeySegment[]): KeyTrack`: puts keys on a track, replacing those in reach, and fits their curves.

- [ ] **Step 1: Failing tests** in `keyframe.commands.test.ts`:
  - `"duplicates keys on their own rows, naming the copies"`: both halves of a split clip, so ids repeat; the copies are `delta` later on each half, the originals stay, one undo removes the copies.
  - `"pastes one field's keys on another of the same kind, and refuses the rest"`: `transform.x` onto `transform.y` works; onto a color it fails with nothing written; copies of two fields fail with `keyframe.many_fields`.
  - `"changes time, value and curve in one undo step"`.
  - `"a flipped key keeps its curve to the key after it"`: three keys, `factor: -1` on the first two; the segment into the third keeps the curve it had.
- [ ] **Step 2:** Run them; they fail.
- [ ] **Step 3:** Pull `landKeys` out of `pasteKeys`; write the two commands on `editKeys` and `ctx.execute`; add `path` to paste.
- [ ] **Step 4:** `scaleKeys`: when the flipped keys sit side by side and a key follows them, the last flipped one takes the curve the old last one had, unmirrored, since the segment to the next key wasn't flipped.
- [ ] **Step 5:** Tools and descriptions, with every code they can fail with. The panel's paste selects the keys it gets back.
- [ ] **Step 6:** Checks pass. README. Commit `feat(keyframe): duplicate, change and paste onto another field`.

### Task 5: Every selected clip is listed, with + Add

**Model:** sonnet

**Interfaces — produces:**

- `KeyField.quiet?: true`: can be keyed, left out of the Add menu. Set by `mask` on each point's coordinates.
- `logic/scope.ts`: `listedOwners({ state, animation, scope, selection, open, timelineScope }): PanelOwner[]`; the hook only reads stores and calls it.
- `logic/add.ts`: `addable(owner: KeyOwner): { section: string; fields: KeyField[] }[]`, in the fields' order, without those that have keys or are `quiet`.

- [ ] **Step 1:** With "Showing: selected clips", every selected owner is listed, also without keys, when it has at least one field. "All animated" lists only owners with keys, volume lines too, as now.
- [ ] **Step 2:** `AddFieldButton` on each group's header: **+ Add** opens a `MenuList` with one submenu per section. Picking a field runs `keyframe.setMany` at the playhead, makes its row the primary one and unfolds the group. Off when there is nothing left to add.
- [ ] **Step 3:** A group without keys shows one line, "Nothing moves yet", and in the band "Press + Add to animate this clip". With nothing selected: "Select a clip to animate it."
- [ ] **Step 4:** The row's menu: **Paste keys here**; **Before the first key** and **After the last key**, each Hold, Loop, Ping-pong and Loop and add up (numbers only), with a check on the current one; **Remove animation**. One list of the four loops, read by the row's repeat icon too. Paste is off with `hint` "Copy some keys first" or "These keys are for another kind of value". Where `field.loops === false` the two loop entries are off with `hint` "Speed and volume lines can't repeat".
- [ ] **Step 5:** Checks pass. READMEs of `keyframe`, `animation`, `mask`. Commit `feat(keyframe): start an animation from the panel`.

### Task 6: Values edited in the row

**Model:** opus

**Interfaces — produces:**

- `KeyField.live?: true`: `previewProps` can draw a value of it before it is saved. Set by `element`'s fields only: `audio`, `mask`, `tint` and `speed` take whole groups, so their picture or sound changes on release.
- `ValueCell({ field, value, onLive, onCommit, disabled })`: `VALUE_CELLS`, a table by `field.blend` (a `step` without `values` toggles). `value` may be `undefined` (mixed): the cell is empty and can still be typed in.
- `useValueEdit(owner, field)`: `{ live(value), commit(value), cancel() }`; `commit` runs one `keyframe.set` at the playhead.

- [ ] **Step 1: The number cell.** The text at the playhead is still written in the DOM by the clock. Dragging it sideways changes it by the field's `display.step` per `cell.pxPerStep` px, live in the picture where `live`; a press that doesn't drag opens a `TypedField` with the shown number, selected. Typed numbers are in shown units (`fromDisplay`) and are brought into `min` and `max`. Escape in either puts it back.
- [ ] **Step 2: The other cells.** Color: a swatch that opens `ColorPicker`, saved once when it closes or on `info.done`, as the inspector does. Choice: a menu of `values` with their `labels`. True or false: one press toggles. `mix`: the words `formatValue` gives, not editable.
- [ ] **Step 3:** A key press inside a cell never reaches the panel's shortcuts (`isTyping` covers the input; the picker and the menu are in a popover outside the panel). An edit doesn't move the selection of keys.
- [ ] **Step 4:** The playhead outside the clip: the value is written at the nearest frame inside, as **Add key** does.
- [ ] **Step 5:** Checks pass. READMEs. Commit `feat(keyframe): edit values in the panel's rows`.

### Task 7: The key popover

**Model:** opus

**Interfaces — consumes:** `TypedField`, `parseTimecode`, `ValueCell`, `keyframe.change`, `selectedCurves`. **Produces:** `KeyframeViewState.editing: { x: number; y: number } | null` (where it opens, on screen); `openKeyEditor(view, at)`.

- [ ] **Step 1:** `Popover` takes `at?: { x, y }` instead of a trigger. Closing, Escape and keeping inside the window stay the same code.
- [ ] **Step 2:** `logic/edit.ts`: `editorState(ownerOf, selection)` gives `{ time, value, field, ease, curveKeys }`. `time` is the earliest key's; `value` and `ease` are `undefined` when the keys differ; `field` is `undefined` with keys of more than one path or kind, and then there is no Value. `curveKeys` is `selectedCurves`, the same segments the strip changes; a `step` row has no Curve. `editorChange(state, form)` gives the input of `keyframe.change` with only what differs, or null.
- [ ] **Step 3:** `KeyEditor`: Time, Value, Curve (the presets and Custom) and `EaseFields`, whose numbers are made from `EASE_KINDS[kind].params`. Give `bezier` its params. Changing a number makes the curve Custom. Enter saves everything in one step and closes; Escape or a press outside leaves it. A time that can't be read marks its box and keeps the popover open.
- [ ] **Step 4:** A double-click on a diamond selects it and opens the popover at it; on a summary diamond, all its keys. A right-click on a key has **Edit time and value…**. (Enter comes with the shortcuts, Task 8.)
- [ ] **Step 5:** It closes when the selection it was opened for changes or loses a key (`pruneSelection`).
- [ ] **Step 6:** Checks pass; `EASE_HELP` still names the same ranges for spring and steps. READMEs. Commit `feat(keyframe): a popover for a key's time, value and curve`.

### Task 8: Toolbar, shortcuts and Alt+drag

**Model:** opus

**Interfaces — produces:** `logic/neighbor.ts`: `neighborTime(times: readonly Micros[], from: Micros, dir: "prev" | "next"): Micros | undefined`. `KeyActionSpec.keyboardOnly?: true` and `KeyActionSpec.view?: "keys" | "curves"` (missing means both).

- [ ] **Step 1: The list.** In `KEY_ACTIONS`:

| Action                          | Shortcut       | Needs     | Toolbar     | Key's menu    |
| ------------------------------- | -------------- | --------- | ----------- | ------------- |
| `previous`                      | Shift+J (app)  | rows      | ‹           |               |
| `add`                           |                | rows      | Add key     |               |
| `next`                          | Shift+K (app)  | rows      | ›           |               |
| `smooth`                        |                | selection | Curves only | yes           |
| `ease`, `easeInto`, `easeOutOf` | F9 keys (app)  | selection | yes         | `ease`        |
| `edit`                          | Enter          | selection |             | first         |
| `cut`                           | Ctrl+X         | selection | yes         | yes           |
| `copy`, `paste`                 | Ctrl+C, Ctrl+V | as now    | yes         | `copy`        |
| `duplicate`                     | Ctrl+D         | selection | yes         | yes           |
| `selectAll`                     | Ctrl+A         | rows      |             |               |
| `remove`, `reverse`, `fit`      | as now         | as now    | `fit`       | the first two |

- [ ] **Step 2: What they do.** Cut copies, and removes only if the copy worked. Duplicate puts copies with the earliest at the playhead and selects them. `add` uses the selected keys' row when they are all on one row, else the primary row, else the first. Previous and next go over all listed rows, and with the panel closed over the selected clips; `KeyControls` uses `neighborTime` too.
- [ ] **Step 3: The keyboard** moves to `panel.shortcuts.hook.ts`. Each action answers by its own `needs`. While the panel has the keyboard, a shortcut of its list whose need isn't met does nothing and goes no further, so Delete, Ctrl+X and Ctrl+D never reach the clips. Paste keeps its own rule. Alt+←/→ moves the selected keys by `timelineConfig.step` frames (Shift: ten), one undo step a press, limited by `clampDelta`; held down it repeats.
- [ ] **Step 4: The app's keybindings** (K, F9 keys, Shift+J, Shift+K) move to `keyframe.bindings.ts`, out of the module file. Shift+J and Shift+K resolve to `preview.seek`; null on a page whose timeline has no panel.
- [ ] **Step 5: Alt+drag** (Alt held at the press): the diamonds stay and clones follow the pointer; the release runs `keyframe.duplicate` and selects the copies. The keys being copied are snap targets too, except at no distance. Alt+drag on the stretch bracket is unchanged.
- [ ] **Step 6: The toolbar** in the approved order, with a thin divider between groups. **Smooth** is pressed when `allSmooth`. Tooltips of the strip's **Ease in** and **Ease out** say which end is slow. When it doesn't fit, a plain wheel over it scrolls it sideways, and **Restore tracks** sits on its own background so it covers nothing that can't be scrolled out.
- [ ] **Step 7:** Checks pass. README. Commit `feat(keyframe): cut, duplicate, nudge and jump between keys`.

### Task 9: Repeats, dimmed ends, little room, many keys

**Model:** sonnet

**Interfaces — produces:** `logic/repeats.ts`: `repeatsInWindow(track, owner, from, to, pxPerSecond): { times: Micros[]; lines: KeySpan[] }`. `logic/picking.ts`: `findKeys(ownerOf, refs): FoundKey[]`, one lookup per track.

- [ ] **Step 1:** Export `LOOPS` from `project` and read `repeat` for the keys a loop plays on each side, inside the owner's span and the window. When two repeats would be closer than `repeats.minGap` px, that side gives a line instead. `RepeatKeys` draws them dotted, without `data-key-ref` and with no pointer events.
- [ ] **Step 2:** Summary diamonds past the clip's ends are dimmed as the rows' are: `summaryTimes` keeps `inside`, and they pass `KeyDiamond` its `outside`.
- [ ] **Step 3:** `sharedPreset`, `allSmooth` and the drag use `findKeys`. Measure 5,000 selected keys before and after and put both numbers in the report; under 10 ms is the aim.
- [ ] **Step 4: Little room.** The panel's floor counts `leastRows` rows, and the lanes keep their first whole lane as now. Under `compactBelow` px (a `ResizeObserver` on the panel writes a data attribute, no React state) the strip is `compactStripHeight` tall and shows no names. A maximized panel's strip is never cut. The divider never stores a height under `minHeight`.
- [ ] **Step 5:** Checks pass. READMEs. Commit `feat(keyframe): show repeated keys, and keep the panel usable when short`.

### Task 10: Try it in the real app, then the docs

**Model:** opus for the tester (a fresh agent that knows video editing and nothing of this code), haiku for the docs

- [ ] **Step 1:** Ask the user to close Cloudy Clip, or to say when it may run. One copy at a time, on a hidden screen without the graphics card, on copies of projects.
- [ ] **Step 2:** From the app's default state (nothing opened by hand first), with a real mouse and keyboard: make an animation from a clip without keys using only the panel; edit each kind of value; the popover with one and with several keys; every shortcut of Task 8, also with no key selected; Alt+drag; paste onto another row; each loop before and after; four clips moved together with a transition and a linked sound among them; arrow keys held down; the Sound page; a timeline 141 px tall; a 1366 px window. Undo each once.
- [ ] **Step 3:** Export a clip with **Loop and add up** before and after, and compare frames with the preview.
- [ ] **Step 4:** Fix what it finds, each fix reviewed. Then the final review of all commits, on opus.
- [ ] **Step 5:** Delete this stage's tests that prove nothing the others don't; say which.
- [ ] **Step 6:** Changelogs (English and Spanish), `docs/motion-graphics.md` percentages, the spec: stage 3 marked done, its leftovers removed or moved to `keyframe`'s README, and this plan deleted. Commit `docs: the keyframes panel is done`.

## Left out on purpose

- Moving several clips to other tracks at once, **fill the frame**, editing values of several clips at once, and pressing near the playhead's head: not in the prototype.
- Loops on volume lines: a line has no end to repeat to. Its menu says so.
- Live picture or sound while dragging a mask, grade, speed or volume number: it changes on release.
- Editing shapes and gradients in the row (gradients are stage 5), and everything in Curves (stage 4).
