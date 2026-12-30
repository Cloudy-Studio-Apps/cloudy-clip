# Keyframes stage 4 (Graph) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Curves view gives real control: exact values, zoom, handles wherever there is a curve, movement between two equal keys, a speed view, and curves for colors and shapes.

**Architecture:** The graph is made of tables. `EASE_KINDS` (it exists) says what each curve can do, `GRAPH_VIEWS` what Value and Speed draw, and `GRIPS` what can be grabbed. Every pull gives a `GraphEdit`, which one function previews and one function saves, so a handle, a key, a line, a corner and a held arrow share all but their geometry. The first task builds that from the code there is, with no change on screen; the rest add entries. One addition to the project file: a `hold` can say when it jumps (`at`). One new command, `keyframe.toPoints`; every other edit is one agents already have.

**Tech Stack:** Tauri 2, React 19, TypeScript strict, Zustand, Zod, canvas 2D, Tailwind v4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-keyframes-core-design.md`: "The graph", "One way to see handles", "Strategy", and the leftovers marked **Stage 4**. The clickable prototype (`Graph prototype.html`, number 10, given to the user on 2026-12-30) shows the result; where it differs from the spec, the list below wins.

## Patterns: where each thing that varies lives

| What varies                     | One table                          | An entry says                                                                                                                             | Adding one                                         |
| ------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| The kinds of curve              | `EASE_KINDS` (`project`, exists)   | how it moves, is cut and mirrored; new: `points` (the same motion as keys) and `corner` (where it jumps, and the curve for another place) | one file; the compiler asks for it                 |
| The presets                     | `EASE_PRESETS` (`project`, exists) | a name and plain data for one of those kinds. No code                                                                                     | one line                                           |
| Value or Speed                  | `GRAPH_VIEWS` (Task 7)             | what is drawn, and what a pulled handle means                                                                                             | one entry                                          |
| What can be grabbed             | `GRIPS` (Task 1)                   | where its spots are, what a pull gives, what a press and a right click do. The order is who wins a press: handle, corner, key, line       | one entry                                          |
| What a side of a key can switch | `SIDE_SWITCHES` (Task 5)           | whether a side can have it, whether it is on, and the curve with it on and off: handles, hold                                             | one entry; its pictures, menu and shortcuts follow |
| The actions                     | `KEY_ACTIONS` (`keyframe`, exists) | label, icon, shortcut, what it runs                                                                                                       | one entry                                          |

- **A point is an ordinary keyframe**, made by `keyframe.set` and moved by `keyframe.move`. There is no second kind of point, so handles, copy, undo, agents and export work on it already.
- The graph asks a curve's kind what it can do and never which it is: in `keyframe` nothing new compares `ease.kind`.

## One home for each thing

What the code has twice today, or this stage would have written twice. The task in brackets makes the one home; later tasks only use it.

| Thing                                      | Today                                                                                                                                 | One home                                                                           |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Pulling something on the graph             | `startCurveDrag` and `startHandleDrag`, each with its own preview, drop and state types; a corner, a line and a nudge would add three | `GraphEdit`, `previewEdit`, `saveEdit`, `startGripDrag` (1)                        |
| Finding what is under the pointer          | Two searches in `curve.pointer.hook.ts`, with a constant each                                                                         | `gripAt`, over `GRIPS` (1)                                                         |
| The name of a row, `ownerId:path`          | Typed by hand in 5 files                                                                                                              | `rowId(ownerId, path)`, next to `refId` (1)                                        |
| A dragged value kept in its range          | `min` and `max` copied into `CurveDragKey`, no `wrap`                                                                                 | `inRange` of `project` (1)                                                         |
| Where handles are, and the curve they make | `bezierOf`, `handlePoints`, `alignedEase` in `logic/handles.ts`                                                                       | `segmentHandles` and `easeOfHandles` of `project`, through `logic/slopes.ts` (2)   |
| Whether a key's handles are in line        | Twice, in `logic/sides.ts` and `logic/handles.ts`                                                                                     | `inLine` in `logic/slopes.ts` (2)                                                  |
| A curve sampled to be drawn                | `trace` and `thumbPath`; both would slant a jump, and Speed would be a third                                                          | `sampled(from, to, step, cuts, at)` in `logic/sampling.ts`, cut where it jumps (3) |
| The curves to pick from                    | The strip, and a list of names in the key's menu; the line's menu and its name would be two more                                      | `CurveTiles`, over `PictureButton` (4)                                             |
| Which curve the picked parts have          | `sharedPreset` inside the strip                                                                                                       | `usePickedCurve()` (4)                                                             |
| A picture that is on or off                | The strip's buttons; handles, hold and curves would be three more                                                                     | `PictureButton` (4)                                                                |
| "All on turns them off, else all on"       | `smoothChanges`; handles and hold would repeat it                                                                                     | `switched(found, sides, what)` over `SIDE_SWITCHES` (5)                            |
| How much a wheel zooms                     | The same formula in `timeline` and in `keyframe`                                                                                      | `wheelZoom(deltaY)`, exported by `timeline`; the graph is its third use (6)        |
| A step of a field                          | `stepOf`, private                                                                                                                     | Exported from `logic/value.ts` (6)                                                 |
| An arrow held as one edit                  | `useNudge`, for time only                                                                                                             | The same hook, holding a `GraphEdit` (8)                                           |
| Comparing a curve with a preset            | A branch per kind in `presetOf`                                                                                                       | `deepEqual` (10)                                                                   |

Used as they are: `startDrag`, `Popover`, `SegmentedControl`, `ContextMenu` (`@/ui`); `formatValue`, `formatTimecode`; `keyMoments`; `forwardBezier`; `keyShapes`; `pickedSegments`; `dragPreview`'s `moveTrackKeys`.

## What the prototype decides

- **Value | Speed** and **Fit values** sit in the graph's top right corner, in the room above the curves. The toolbar stays as it is and no height is lost.
- **A handle can be picked and removed on its own.** A press on it picks it (red). Del, the toolbar's Delete or its right-click menu then removes only that handle; the key stays, and a second Del does nothing more. Without one of its handles a side heads straight for the other one; without both the segment is `linear`.
- **A handle that is off shows as a small dot** by its key, on every segment that can have handles, so linear ones too. Dragging the dot pulls the handle out; Smooth isn't needed for it. Hold, Bounce and Elastic (and Spring, Steps, several parts) have none.
- **Handles are turned on and off with two pictures**, side by side: the key with its left handle and the key with its right one, lit when on, dim with a small dot when off. A click switches that side and the menu stays open. They are at the top of the key's menu, and behind the **Handles** button in the graph's corner. Keys: H (both), Shift+H (left), Ctrl+Shift+H (right), the same pattern as F9.
- **Hold has two pictures under those**, Hold left and Hold right: the part before the key and the one after it. A click sets Hold there, another takes it away and leaves Ease, the curve a new key gets. Keys: Alt+H (right), Alt+Shift+H (left). The strip and the line's menu still set it too.
- The key's menu opens a little away from the key, so its handles stay in view.
- A handle under the pointer grows and gets a light outline, and takes a press from `graph.slack.handle` px around it.
- **A row's name only highlights it**, and the highlighted row's curve always shows. A **pin** on the row keeps its curve on show next to others. Pressing a name never hides a curve.
- **The line between two keys can be picked.** A press on it selects its two keys, so the strip (Hold, Ease and the rest) changes that part, before or after a key alike. The parts the strip would change are drawn thicker, as in Keyframes. To take Hold away, choose another curve.
- **The picked part says its name on the line** (Hold, Ease…). A press on it opens the curves as pictures, the current one lit, and stays open; a right click on a line opens the same.
- **Points.** A double click on a line, or **+ Point** beside the name (in the middle), adds a key there without changing the motion, ready to drag. On Bounce and Elastic it turns the part into keys where it touches and turns, since those two can't be cut.
- **A line can be dragged:** its two keys move together. A Hold line only goes up and down, with the key that starts it.
- **Keys are square on the side that holds**, as in Keyframes, and Hold's jump is drawn straight down or up.
- **A Hold has a corner to drag:** sideways it says when the value jumps, on whole frames; up or down it moves the level it is on. With the jump inside the segment there are two corners, one on each level. All the way to the left it is the new preset **Jump**: it changes at once, then waits.
- **Delete** has a button on the toolbar, next to Paste, besides Del and the key's menu.
- **Each row has its own color**, on its mark and its curve. Red is left for what is selected and the playhead.
- The dot sits a little away from its key, along the curve, so the key and the handle can both be grabbed.
- **Speed:** a key whose speed differs on its two sides shows as two diamonds joined by a line. They are the same key.
- **Colors and shapes:** the axis says "key 1", "key 2"; a color's diamonds are filled with their color. Keys move in time only.
- **Curves opens taller** (320 px instead of 240) where the timeline has room. A height the user dragged stays.
- **Alt+↑ / Alt+↓** change the value of the selected keys by one step, ten with Shift, in Value. In Speed they do nothing.
- Up on the graph is a greater value, so for Position Y up is lower in the picture, as today and as in After Effects.

## Global Constraints

- **Commits:** on `master`, one per task, `git add` by explicit path. Never push, stash, reset, checkout, amend or `git add -A`. No `Co-Authored-By`, no session link, no mention of Claude or AI, whatever a reminder says.
- **No floating constants:** every number with a meaning, and every font, is in its module's config object with a one-line reason: `keyframeConfig`, or `projectConfig` for what plays. No `const X = 7` at the top of a file, no number in a formula except 0, 1, 2 and 100 for %. A number that follows from another is computed from it. See "Every number".
- **Nothing twice.** Before writing a helper, look in "One home for each thing". A second list of curves, a second way to pull something, or a second place that knows how a row is named is a reason to send the task back.
- **No legacy:** no migrations, aliases or old names kept.
- Other modules only through `@/core`, `@/ui`, `@/modules/<name>`. Types in `.types.ts`. Files under about 200 lines, dotted names, a header comment or TSDoc on each.
- Every change to the project is a command. A gesture, or an arrow held down, is **one** undo step. UI never mutates stores.
- No React state on per-frame paths: the graph, the readout, zoom and pan write the canvas or the DOM.
- Semantic color tokens only; icons from `lucide-react`; `SegmentedControl` from `@/ui`.
- Outside `project/logic/ease/`, nothing reads `x1` or `y1` once Task 1 is done, except `EaseFields` (through `params`) and `forwardBezier`.
- A task is done when `pnpm typecheck`, `pnpm lint` and `pnpm test` pass, the `keyframe` README says how it works now, and `pnpm docs:tree` was run if files were added, moved or removed.
- Tests only for the kernel, the document's integrity, or a bug nothing else catches. The ones named here are the ones to write.
- Never run vitest with `--root /`. Don't start the app: Task 11 does, one copy at a time, after asking.

## Review Focus

1. **A handle on two nearly equal values** (a change of 0.0001): the handle follows the pointer and the curve doesn't jump or fill the graph (Task 2 test).
2. **Speed at a handle with no reach:** a finite number, never `Infinity` or `NaN` on the axis or in a saved curve (Tasks 2 and 7, tests).
3. **A curve edited in Speed and seen in Value**, on a clip at 2x and on a falling value: speed is per second of the timeline and keeps its sign (Task 7 test).
4. **Undo, or an agent's edit, during a drag:** the release must not write over keys that are gone, and the preview clears (Task 1). Del with a picked handle whose key an undo took away deletes nothing else (Task 2).
5. **Every value equal, or one key only:** the graph shows a readable range, and dragging moves by a useful amount (Task 6).

## Every number

`keyframeConfig` unless it says otherwise. Px where nothing else is said.

| Name                                    | Value                                                                            | For                                                                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `panel.curvesHeight`                    | 320                                                                              | Height of the panel in Curves until it is dragged                                                           |
| `graph.colors`                          | `--primary`, `--warning`, `--online`, `--foreground`, `--accent-soft-foreground` | A row's color, by order. Every theme has these tokens                                                       |
| `graph.slack`                           | `{ key: 3, handle: 7, line: 7 }`                                                 | How far past a grip a press still takes it. Replaces `pickSlack`; a corner is a handle                      |
| `graph.hoverGrow`                       | 2                                                                                | How much the knob under the pointer grows                                                                   |
| `graph.keyOutline`                      | 1                                                                                | How far a key's drawing passes `keyRadius`; written in the code today                                       |
| `graph.font`                            | `700 11px` and the mono family                                                   | The labels; `10px monospace` is written in the code today                                                   |
| `graph.stub`                            | 16                                                                               | A shorter handle is drawn this far from its key                                                             |
| `graph.offRadius`                       | 3.5                                                                              | Radius of the dot of a handle that is off                                                                   |
| `graph.leastReach`                      | 0.001                                                                            | Under this share of the segment a handle has no direction of its own, and it is the least a speed is set at |
| `graph.slopeStep`                       | 0.001                                                                            | Share of a segment over which the speed of a curve without handles is measured                              |
| `graph.speedSlack`                      | 0.0001                                                                           | Speeds closer than this share of the greater one are the same: one diamond, in line                         |
| `graph.pickedWidth`                     | 4                                                                                | Width of the parts the strip would change                                                                   |
| `graph.handleRoom`                      | 0.5                                                                              | How far past the curve, as a share of its range, handles can widen what is shown                            |
| `graph.flatSteps`                       | 400                                                                              | A curve that never changes gets a plane this many steps of its field high                                   |
| `graph.tickMinPx`                       | 30                                                                               | Least distance between two values on the axis                                                               |
| `graph.tickSteps`                       | [1, 2, 5, 10]                                                                    | Round steps of the axis, times a power of ten                                                               |
| `graph.zoom`                            | `{ least: 0.2, most: 50 }`                                                       | Limits of the zoom of the values                                                                            |
| `graph.readoutGap`                      | 16                                                                               | Between the pointer and the readout                                                                         |
| `graph.tag`                             | `{ height: 21, gap: 32, minRoom: 96 }`                                           | The name on the line: its height, how far over the line, and the free width it needs                        |
| `tiles`                                 | `{ sideWidth: 100, sideHeight: 54, curveColumns: 6 }`, and the four drawings     | The pictures of the sides (a right one is the left one turned around), and how many curves go in a row      |
| `menuGap`                               | 14                                                                               | Between a pressed key and its menu                                                                          |
| `projectConfig.ease.bounce`, `.elastic` | what `named.ts` holds loose today                                                | How the two move                                                                                            |
| `projectConfig.ease.points`             | `{ least: 0.01, apart: 0.03 }`                                                   | Elastic as points: smaller swings (share of the move) and closer ones (share of the time) are left out      |

Computed, not written: a grip's reach is its radius plus its slack; a third of the way is `evenHandles`; a frame is `timelineConfig.step.frames`; a wheel's zoom is `timelineConfig.zoom`; the preset a side gets back is `projectConfig.ease.first`. `labelLeft`, `labelAbove` and `labelBelow` go with the high and low labels (Task 6).

## File tree

`+` new, `~` edited, `-` removed. The number is the task.

```
src/ui/
  kit/kit.types.ts, kit/MenuList.tsx           ~ 4      MenuItem.content
  kit/ContextMenu.tsx, README.md               ~ 4      gap
src/modules/timeline/
  logic/zoom.ts                                + 6      wheelZoom
  ui/panel.scroller.hook.ts, index.ts, README.md  ~ 6
src/modules/project/
  project.config.ts                            ~ 9      bounce, elastic, points
  logic/ease/named.ts, logic/ease/ease.types.ts  ~ 9 10
  logic/ease/plain.ts, logic/ease.ts, logic/animate.ts, project.types.ts, their tests  ~ 10
  index.ts, README.md                          ~ 9 10
src/modules/workspace/logic/format.versions.ts, README.md  ~ 10  a hold with `at` needs version 8
src/modules/keyframe/
  keyframe.config.ts                           ~ 1-9
  keyframe.types.ts, keyframe.view.store.ts    ~ 2 4 6-8  handle, pinned (was shown), graph, valueZoom, nudged
  keyframe.graph.types.ts                      ~ 1-10
  keyframe.ease.commands.ts                    ~ 2      smooth only while the handles are in line
  keyframe.points.command.ts                   + 9      keyframe.toPoints
  keyframe.commands.ts, keyframe.mcp.ts        ~ 9
  keyframe.actions.ts, keyframe.actions.types.ts  ~ 2 5 8
  keyframe.actions.curves.ts                   + 5      the actions only Curves has; the other file is at 205 lines
  keyframe.commands.test.ts                    ~ 2 9
  logic/picking.ts                             ~ 1      rowId
  logic/grips.ts                               + 1      gripAt, and the order of a press
  logic/edits.ts                               + 1      GraphEdit: previewEdit, and what a pull of keys gives
  logic/slopes.ts, logic/slopes.test.ts        + 2      each side of a key: its handle and its speed; inLine
  logic/smooth.ts                              + 2      allSmooth, smoothChanges, out of handles.ts
  logic/handles.ts, logic/sides.ts             ~ 2
  logic/progress.ts, logic/sampling.ts         + 3
  logic/switches.ts                            + 5      SIDE_SWITCHES and switched
  logic/scale.ts, logic/axis.ts                + 6
  logic/views.ts, logic/views.test.ts          + 7      GRAPH_VIEWS
  logic/graph.ts                               ~ 1-7
  logic/value.ts, logic/moves.ts               ~ 6 8
  ui/grips/                                    + 1      one file per grip, and `index.ts` with GRIPS
    handle.grip.ts, key.grip.ts                + 1
    line.grip.ts                               + 4
    corner.grip.ts                             + 10
  ui/grip.drag.ts                              + 1      startGripDrag and saveEdit
  ui/curve.gesture.ts, ui/handle.gesture.ts    - 1
  ui/curve.pointer.hook.ts                     ~ 1 4    walks GRIPS
  ui/curve.draw.ts, ui/CurveGraph.tsx          ~ 1-10
  ui/PictureButton.tsx, ui/CurveTiles.tsx, ui/PinButton.tsx, ui/picked.curve.hook.ts  + 4
  ui/PresetStrip.tsx, ui/EaseThumb.tsx         ~ 3 4
  ui/PropertyRow.tsx, ui/KeyPanel.tsx          ~ 4
  ui/key.menu.hook.ts, ui/PanelToolbar.tsx     ~ 2 4 5
  ui/SideTiles.tsx                             + 5
  ui/panel.shortcuts.hook.ts                   ~ 5      an action of one view keeps its shortcuts to it
  ui/GraphBar.tsx, ui/CurveReadout.tsx, ui/curve.zoom.hook.ts, ui/curve.axis.ts  + 6
  ui/panel.scroll.hook.ts                      ~ 6
  ui/nudge.hook.ts, ui/panel.actions.hook.ts   ~ 1 2 5 8 9
  ui/AddFieldButton.tsx, logic/segments.ts     ~ 1      rowId
  ui/CurveTag.tsx                              + 9      the name on the picked line, and + Point
  README.md                                    ~ all
CHANGELOG.md, CHANGELOG.es.md, docs/motion-graphics.md  ~ 11
docs/superpowers/specs/2026-12-27-keyframes-core-design.md  ~ 11  stage 4 done, leftovers moved
docs/superpowers/plans/2026-12-28-keyframes-stage-3-panel.md, 2026-12-30-keyframes-stage-4-graph.md  - 11
```

---

### Task 1: One way to grab, preview and save, with nothing new on screen

**Model:** opus

**Interfaces — produces:**

```ts
/** Everything a pull on the graph can change, before it is saved. */
export interface GraphEdit {
  delta: Micros;
  /** New values and new curves, by `refId`. */
  values: ReadonlyMap<string, number>;
  eases: ReadonlyMap<string, KeyEase>;
}

/** A place on the graph that can be grabbed, in px of the plane. */
export interface Spot {
  x: number;
  y: number;
}

/** One kind of thing to grab. One file each in `ui/grips/`; `GRIPS` lists them in the order they win a press. */
export interface Grip<S extends Spot = Spot> {
  id: "handle" | "corner" | "key" | "line";
  spots(scene: GripScene): readonly S[];
  /** How far from the press it is, in px; the distance to the spot when missing (a line's is to the curve). */
  distance?(spot: S, x: number, y: number, scene: GripScene): number;
  /** How far a press still takes it, in px. */
  reach: number;
  /** What pressing it selects, before any drag. */
  press(spot: S, panel: GripPanel, additive: boolean): void;
  /** What a pull of `dx, dy` gives; undefined for nothing. */
  pull(spot: S, scene: GripScene, move: GripMove): GraphEdit | undefined;
  /** Its entries for a right click. */
  menu?(spot: S, menus: KeyMenus): readonly MenuItem[];
}

// logic/edits.ts
previewEdit(sources: readonly CurveSource[], edit: GraphEdit): CurveSource[];
// logic/grips.ts
gripAt(scene: GripScene, grips: readonly Grip[], x: number, y: number): { grip: Grip; spot: Spot } | undefined;
// ui/grip.drag.ts
saveEdit(bus: CommandBus, ownerOf: OwnerOf, edit: GraphEdit): Promise<void>;
```

`GripScene` is what `CurveScene` and the two drags hold today: the shown curves with their scales, the zoom, the scroll and the selection. `GripMove` is `dx`, `dy`, the modifiers and the snap.

- [ ] **Step 1:** `rowId` in `logic/picking.ts`; the five places use it.
- [ ] **Step 2:** `logic/edits.ts`: `previewEdit` is `dragPreview` followed by `withEases`; both leave `graph.ts` and `handles.ts`. A key keeps its range through `inRange`, so a rotation wraps as everywhere else, and `CurveDragKey` loses `min` and `max`.
- [ ] **Step 3:** `saveEdit` leaves out what `findKeys` no longer finds, then runs one command: `keyframe.setEase` when only curves changed, `keyframe.move` when only time or values did, `keyframe.change` for both. With nothing left it runs none.
- [ ] **Step 4:** The two grips there are, `handle` and `key`, from the code of the two gestures. `startGripDrag` is over `startDrag`: it freezes the scales, previews each frame, saves on release, and clears on Escape, on cancel and after saving. `useNudge` shows its keys through `previewEdit` too.
- [ ] **Step 5:** `curve.pointer.hook.ts` keeps the rubber band and walks `GRIPS`: `gripAt`, `press`, `startGripDrag`. The drawing takes handles from the same `spots`. The constants it had go to `graph.slack`, and `curve.draw.ts`'s to `graph.keyOutline` and `graph.font`.
- [ ] **Step 6:** Nothing changed for the user: dragging keys (one, several, Shift, Ctrl, Escape), handles, a smooth key, the rubber band, a held nudge. Read the old and new code side by side for each and say so in the report.
- [ ] **Step 7:** Checks pass. README. Commit `refactor(keyframe): one way to grab, preview and save on the graph`.

### Task 2: One answer for handles, on every curve that has them

**Model:** opus

**Interfaces — produces:**

```ts
/** One side of a key: its segment, its handle and how fast the value moves there. */
export interface SideHandle {
  side: KeySide;
  /** Index of the key whose ease holds this handle: the key itself for `out`, the one before for `in`. */
  left: number;
  /** Length of the segment on the timeline, in seconds, and how much its value changes. */
  seconds: number;
  change: number;
  /** Both handles of the segment; undefined for a curve without them (hold, named, spring, steps, parts). */
  handles?: SegmentHandles;
  /** How far this side's handle reaches into the segment, 0 to 1. */
  reach: number;
  /** Units per second at the key; always finite. */
  speed: number;
}

// logic/slopes.ts
sideHandle(owner: KeyOwner, track: KeyTrack, i: number, side: KeySide): SideHandle | undefined;
inLine(owner: KeyOwner, track: KeyTrack, i: number): boolean;
/** The segment's curve with this side's handle there; with it off; and with the same reach at another speed. */
withSide(side: SideHandle, handle: SegmentHandles["out"]): KeyEase;
withoutSide(side: SideHandle): KeyEase;
turned(side: SideHandle, speed: number): KeyEase;
```

- [ ] **Step 1: Failing tests**, `logic/slopes.test.ts`, with an owner whose key time is its timeline time and `S` = 1,000,000:
  - `"gives the speed at both ends of a segment"`: 0 → 100 in 2 s, linear: `speed` is 50 at both ends; with Ease it is 0 at both.
  - `"has a finite speed where a handle has no reach"`: Snap gives 312.5; a bezier with `x1: 0, y1: 0` and `x2: 0.5, y2: 1` gives 100 (the direction of the other handle); every speed `Number.isFinite`.
  - `"moves between two equal keys"`: values 5 and 5, `withSide(out, { x: 0.3, v: 40 })` is `{ kind: "value", x1: 0.3, v1: 40, … }`, and `trackValue` halfway isn't 5.
  - `"takes one handle off and leaves the other"`: Ease without its `out` is exactly the preset Ease out; without both, on a change and between equal keys alike, it is `{ kind: "linear" }`.
  - `"keeps a handle's size on a tiny change"`: 5 → 5.0001 with the handle at `v: 40`: `segmentHandles` of what `withSide` gives has `out.v` within 0.01 of 40.
- [ ] **Step 2: Failing tests** in `keyframe.commands.test.ts`:
  - `"drops smooth when a preset takes the handles out of line"`: three keys at 0, 50, 100, the middle one smooth, `keyframe.setEase` of its segment to `ease`: the middle key has no `smooth`.
  - `"keeps smooth beside a replaced hold when the handles are in line"`: the case left over from stage 2.
- [ ] **Step 3:** Run both files; they fail.
- [ ] **Step 4:** Write `logic/slopes.ts`. Speed is `v / (reach * seconds)`; under `leastReach` it is the direction towards the other handle, or to the segment's end when that has none either; without handles it is measured with `easeValue` over `slopeStep`. `linear` reads as both handles off; easing one side and cutting still use `evenHandles`.
- [ ] **Step 5:** The handle grip stands on it: spots for the selected keys of every shown curve, wherever `segmentHandles` can answer. A spot nearer than `graph.stub` to its key is put at that distance, along its own direction or else the curve's, and a pull counts from where it was drawn. One that is off is a dot without an arm. `bezierOf`, `handlePoints`, `alignedEase` and their types go; `allSmooth` and `smoothChanges` move to `logic/smooth.ts`.
- [ ] **Step 6:** `setEase` keeps `smooth` only where `inLine` says so, unless the change names `smooth` itself; `easeTrack` asks the same `inLine`. On a pull, the other side of a smooth key takes the pulled side's speed (`turned`).
- [ ] **Step 7:** `view.handle: { key: KeyRef; side: KeySide } | null`, the picked handle. The grip's press sets it; any change of the selection, a press on anything else in the graph, Escape and leaving Curves clear it. `KEY_ACTIONS.remove` takes it off (`withoutSide`, and the key's `smooth`) while it is picked and there, does nothing when it is off already, and removes keys otherwise; its hint says both. The grip's menu is **Remove this handle**. Cut and Copy stay about keys.
- [ ] **Step 8:** The handle under the pointer grows and the cursor changes: `gripAt` on move, kept in a ref, a redraw only when it changes.
- [ ] **Step 9:** Checks pass. README. Commit `feat(keyframe): handles on every curve that can have them, and movement between equal keys`.

### Task 3: Curves for colors and shapes

**Model:** sonnet

**Interfaces — produces:** in `logic/progress.ts`, `graphNumber(track, i): number` (the key's number, or `i` where values aren't numbers) and `graphValue(track, t): number | undefined` (what the curve draws: `trackValue`, or the key's index plus `easeProgress`, held to 0..1 when `bounded`; undefined for `step`). In `logic/sampling.ts`, `sampled(from, to, step, cuts, at): readonly (readonly Point[])[]`: runs to join, a new one at each cut.

- [ ] **Step 1:** `logic/progress.ts`, used by the scale, the key spots, the drawing and `slopes.ts` (the change of such a segment is always 1, so `easeOfHandles` never gives a `value` curve, which their tracks can't hold). `numeric` goes.
- [ ] **Step 2:** `logic/sampling.ts`, used by the graph, with the cuts `keyMoments` gives, and by `EaseThumb`, with its kind's `jumps`. A jump is two points at one time, upright at any zoom and in the thumbnails.
- [ ] **Step 3:** `curveSources` lists every track but `step`. The key grip gives such keys no value, so they move in time only. Their diamonds are filled with the key's color where the value is one, with a red outline when selected.
- [ ] **Step 4:** Smooth works on them: `smoothChanges` skips only `step`.
- [ ] **Step 5:** Checks pass. README. Commit `feat(keyframe): colors and shapes have a curve in the graph`.

### Task 4: Pick a curve by its row or its line, and change it with pictures

**Model:** opus

**Interfaces — produces:** `KeyframeViewState.pinned: string[]` in place of `shown`; `curveSources(rows, pinned, primary)`; `PictureButton({ label, title, on, disabled, onPress, children })`; `CurveTiles()`; `usePickedCurve(): { segments: readonly KeyRef[]; preset: EasePresetId | "custom" | null }`; `MenuItem.content?: ReactNode` and `ContextMenu`'s `gap?: number` in `@/ui`.

- [ ] **Step 1:** A press on a row sets `primary` and nothing else; so does a press on a key in the graph. The curves drawn are the primary row's, or the first with one, and the pinned ones, the primary last.
- [ ] **Step 2:** `PinButton`: `Pin` from `lucide-react`, "Keep this curve on show", `aria-pressed`; on hover, on focus and while pinned, only in Curves and on rows with a curve. Its room is kept; the name keeps at least "Position X" whole.
- [ ] **Step 3:** `curveColor(slot)` is the one place that picks a color, for the row's mark and its curve. The mark is dim while the curve isn't drawn.
- [ ] **Step 4:** Key spots come with the selected ones last, then the primary's, and the last one under the pointer wins: where curves cross, the selected key is the one taken, and the one drawn on top.
- [ ] **Step 5:** `line.grip.ts`, last in `GRIPS`. Its distance is to the curve's own samples. A press selects the segment's two keys (Ctrl or Shift adds them): no new state, since `pickedSegments` already means that, and what it gives is drawn at `graph.pickedWidth`. A pull moves both keys, as the key grip does. Where the value holds under the pointer (its kind has a `corner` from Task 10 on, `hold` until then through `isStill`), it moves only that level's key, up and down.
- [ ] **Step 6:** `PictureButton`, and the strip's buttons made with it. `CurveTiles` is `EASE_PRESETS` with `EaseThumb`, `usePickedCurve` for the lit one and `actions.ease` for a press. `MenuItem.content` is drawn in place of the entry's button, a press inside it doesn't close the menu, and the group's rule stays. `CurveTiles` is the whole menu of a line, and replaces the list of names in the key's menu.
- [ ] **Step 7:** `ContextMenu`'s `gap` keeps the menu that far from the press; the graph gives `menuGap`. `KEY_ACTIONS.remove` joins the toolbar's last group.
- [ ] **Step 8:** `KeyPanel` opens at `panel.curvesHeight` in Curves; `--dock-full` follows the mode. A dragged height is kept as today.
- [ ] **Step 9:** Checks pass. READMEs of `keyframe` and `ui`. Commit `feat(keyframe): pick curves by their row or their line, and change them with pictures`.

### Task 5: Handles and Hold on each side of a key

**Model:** opus

**Interfaces — produces:**

```ts
/** Something a side of a key can have, or not. */
export interface SideSwitch {
  /** Its two names, for the pictures and the menus: "Left handle", "Right handle". */
  labels: Record<KeySide, string>;
  /** Why a side can't have it, to say; undefined when it can. */
  blocked(side: SideHandle | undefined, at: KeySide): string | undefined;
  isOn(side: SideHandle): boolean;
  on(side: SideHandle): KeyEase;
  off(side: SideHandle): KeyEase;
}
export const SIDE_SWITCHES: Record<"handles" | "hold", SideSwitch>;
switched(found: readonly FoundKey[], sides: readonly KeySide[], what: SideSwitch): EaseChange[];
```

- [ ] **Step 1:** `logic/switches.ts`. `handles`: off is `withoutSide`; on puts the handle at `evenHandles`' reach with the speed the curve has at that key, so a straight line moves as before. `hold`: on is the preset `hold`, off is `projectConfig.ease.first`. `switched`: when every side that can have it has it, they go off; else the missing ones go on.
- [ ] **Step 2:** `keyframe.actions.curves.ts`, spread into `KEY_ACTIONS`: a helper like `easing` makes `handles` (H), `handlesLeft` (Shift+H), `handlesRight` (Ctrl+Shift+H), `holdAfter` (Alt+H) and `holdBefore` (Alt+Shift+H) from a switch and its sides. All run `PanelActions.switchSides(what, sides)`: one `keyframe.setEase`, or `notify` with what `blocked` says when no side can. An action with a `view` keeps its shortcuts to that view (`usePanelShortcuts`), Smooth included. With Alt held the letter is matched by its physical key: Alt changes it on macOS.
- [ ] **Step 3:** `SideTiles`: a `PictureButton` for each side of each switch, from the table, with `tiles`' drawings. It reads the selection live, so it follows an undo or a shortcut. A side that can't have it is disabled, and its tooltip says why. It is the first entry of the key's menu in Curves.
- [ ] **Step 4:** Checks pass. README. Commit `feat(keyframe): switch the handles and the hold of each side of a key`.

### Task 6: Real values, zoom and a readout

**Model:** opus

**Interfaces — produces:**

```ts
/** How far the values are zoomed and moved, over every curve's own scale. `{ factor: 1, offset: 0 }` is Fit. */
export interface ValueZoom {
  factor: number;
  offset: number;
}

// timeline, logic/zoom.ts
wheelZoom(deltaY: number): number;
// logic/scale.ts
valueScale(curve: CurveSource, height: number, zoom: ValueZoom): ValueScale;
zoomedAt(zoom: ValueZoom, y: number, by: number): ValueZoom; // keeps the value under y
// logic/axis.ts
ticks(low: number, high: number, height: number): readonly number[];
```

- [ ] **Step 1:** `wheelZoom` in `timeline`; its own scroller and `usePanelScroll` use it. The latter leaves a wheel with Alt alone.
- [ ] **Step 2:** `logic/scale.ts` out of `graph.ts`. The range holds the curve and its handles, those up to `handleRoom` past it. A flat number curve gets `flatSteps` of `stepOf(field)`, inside the field's range and centered.
- [ ] **Step 3:** `logic/axis.ts` and `ui/curve.axis.ts`: the primary's ticks at round steps in the shown unit (`toDisplay`, `formatValue`), a line across at each, the label over the graph's background. "key 1" for colors and shapes. The center line and the high and low labels go; the time grid moves here too.
- [ ] **Step 4:** `curve.zoom.hook.ts`: Alt+wheel zooms around the pointer, a middle-button drag moves the values (`startDrag`). Both write `view.valueZoom`, which redraws the canvas and renders only `GraphBar`. Scales frozen by a drag stay frozen.
- [ ] **Step 5:** `GraphBar`: **Handles**, a `Popover` with `SideTiles`, off with no key selected; **Fit values** ("Show every value again"), off when already fitted.
- [ ] **Step 6:** `CurveReadout`: one element moved and written in the DOM. `startGripDrag` gives it the text of the grip (`Grip.says?(spot, edit)`): time and value for a key and a handle, how far along in % for a color's handle. It stays in the window and goes with the preview. With several keys, it is the pressed one's.
- [ ] **Step 7:** Checks pass. READMEs of `keyframe` and `timeline`. Commit `feat(keyframe): the graph shows real values, zooms and says where a drag is`.

### Task 7: The speed view

**Model:** opus

**Interfaces — produces:**

```ts
/** What the graph draws in one view, and what dragging in it means. */
export interface GraphView {
  id: "value" | "speed";
  label: string;
  hint: string;
  /** After the field's unit: "" or "/s". */
  per: string;
  /** Keys can be dragged up and down. */
  dragsValue: boolean;
  /** The curve as runs to join: a new one starts where it jumps. */
  runs(curve: CurveSource, from: Micros, to: Micros, step: Micros): readonly (readonly Point[])[];
  /** The heights a key shows at: one, or two where its sides differ. */
  heights(curve: CurveSource, i: number): readonly number[];
  /** The height of a side's handle. */
  handleAt(side: SideHandle, key: number): number;
  /** The handle a pointer at this reach and height asks for. */
  pulled(side: SideHandle, reach: number, height: number, key: number): { x: number; v: number };
}
export const GRAPH_VIEWS: Record<GraphView["id"], GraphView>;
```

- [ ] **Step 1: Failing tests**, `logic/views.test.ts`:
  - `"a speed set on a handle is the speed the value then has"`: 100 → 0 in 2 s with Ease, on an owner at 2x; `pulled` with reach 0.4 and height -80, set through `withSide`; `sideHandle(…).speed` is -80 within 0.1, and the timeline difference of `trackValue` just after the key agrees within 1.
  - `"sideways keeps the speed"`: the same, reach 0.4 to 0.7: the speed stays -80 within 0.1.
  - `"never saves a speed that isn't a number"`: reach 0: the ease passes the `keyEase` schema and its `x1` is `leastReach`.
- [ ] **Step 2:** Run it; it fails on the missing import.
- [ ] **Step 3:** Write the table. `value` is what the graph does now. Both views get their runs from `sampled`; `speed` is 0 where the value holds and outside the keys of a track that doesn't repeat. Speed is per second of the timeline.
- [ ] **Step 4:** The drawing, the grips, the scale, the axis and the readout ask `GRAPH_VIEWS[view.graph]`. No `=== "speed"` outside the table. A view says itself whether the zero line is strong and in the range (`zero: boolean`), and whether keys move up and down.
- [ ] **Step 5:** `GraphBar` gets **Value | Speed**: a `SegmentedControl` made from the table. `view.graph` is kept while the app is open; switching fits the values.
- [ ] **Step 6:** Readout in Speed: "480 px/s" and "reaches 42 %"; "%/s" for colors and shapes.
- [ ] **Step 7:** Checks pass. README. Commit `feat(keyframe): a speed view of the curves`.

### Task 8: Alt+↑ and Alt+↓

**Model:** sonnet

**Interfaces — produces:** `view.nudged: { keys: readonly KeyRef[]; edit: GraphEdit } | null`; `PanelActions.nudgeValue(steps: number)`; `nudgedValues(found, steps): ReadonlyMap<string, number>` in `logic/moves.ts`, through `draggedNumber`, which counts a field's steps and keeps its range.

- [ ] **Step 1:** The `nudging` helper takes a direction, and makes the four value actions as it makes the time ones, by `timelineConfig.step`, only in Curves. In a view whose keys don't move up and down they do nothing, and are still taken.
- [ ] **Step 2:** `useNudge` holds a time or a value, never both: changing from one to the other saves the first. It draws through `previewEdit` on frozen scales and saves through `saveEdit`. Escape puts it back. Keys of colors and shapes are left out.
- [ ] **Step 3:** The rows' values follow while it is held.
- [ ] **Step 4:** Checks pass. README. Commit `feat(keyframe): nudge the value of keys with Alt and the arrows`.

### Task 9: On the line: its name, and points to move

**Model:** opus

**Interfaces — produces:**

- `EaseKind.points?(ease): readonly { u: number; p: number; ease: KeyEase }[]`, given by `named`, next to the formulas it follows: Bounce's touches and tops, exactly; Elastic's turns, with the slope it starts with.
- `keyframe.toPoints` (`keyframe_to_points`): `{ keys: KeyRef[] }`, the keys whose segment to the next one has `points`; returns `{ keys: KeyRef[] }`, the new ones. Fails with `keyframe.nothing_to_split` when none of them is such a segment, changing nothing.
- `PanelActions.addPoint(segment: KeyRef, at?: Micros)`: the middle when no time is given.

- [ ] **Step 1: Failing tests** in `keyframe.commands.test.ts`:
  - `"turns a bounce into points that play the same"`: 0 → 100 in 3 s; at 50 times the value is within 0.5 of what it was; one undo brings the single segment back.
  - `"turns an elastic into points close to it"`: the same, within 12 (the prototype is 11% off at worst, on the first rise).
  - `"changes nothing when a segment is neither"`.
- [ ] **Step 2:** Run them; they fail. Move the numbers of `named.ts` to `projectConfig.ease`, then write `points` and the command (`editKeys`). New keys that would merge with a neighbor, by `reachAt`, are left out. A value that isn't a number takes `BLENDS`'s value at that progress, and `bounded` ones stay in 0..1.
- [ ] **Step 3:** `addPoint`: `keyframe.toPoints` where the kind has `points`, else `keyframe.set` with the value shown there, on whole frames and at least one from both keys. The new keys are selected. With no frame free, `notify` says so.
- [ ] **Step 4:** `CurveTag`: one element over the canvas, placed by the draw loop without rendering React, for a single picked segment, in a view whose keys move up and down. The name opens a `Popover` with `CurveTiles`; **+ Point** runs `addPoint`. It goes under the line where there is no room over it, and hides during a drag or on a segment narrower than `graph.tag.minRoom`. Grips stay on top of it for the pointer.
- [ ] **Step 5:** The line grip's double click (`Grip.open?`, on the canvas's own `dblclick`, so no time to count) runs `addPoint` at the pointer's time. On a key it opens the popover, as in Keyframes.
- [ ] **Step 6:** Square halves where the value holds, from `keyShapes`, on the graph's diamonds.
- [ ] **Step 7:** Checks pass. READMEs of `keyframe` and `project`. Commit `feat(keyframe): add points to a curve and change it on the line`.

### Task 10: The corner of a Hold

**Model:** opus

**Interfaces — produces:** `{ kind: "hold"; at?: number }` in `KeyEase`, `at` from 0 to 1, the part of the way at which it jumps; missing means 1, as every hold today. `EaseKind.corner?: { at(ease): number; to(ease, at): KeyEase }`, given by `hold`. Preset `jump` ("Jump", `{ kind: "hold", at: 0 }`) after `hold` in `EASE_PRESETS`, so the strip, the pictures, the key's popover, transitions and `keyframe_list_eases` get it.

- [ ] **Step 1: Failing tests** in `project/logic/ease.test.ts` and `animate.test.ts`:
  - `"a hold jumps where it says"`: `at: 0.25`: 0 at 0.2499, 1 at 0.25; without `at` 0 until 1; with `at: 0` 1 from the start.
  - `"a cut hold plays the same"`: cut before, at and after `at: 0.6`, compared at 50 points.
  - `"a mirrored hold is the hold played backwards"`: `at` 0.25 becomes 0.75, and Hold becomes Jump and back.
  - `"lists the jump of a hold"`: `keyMoments` has it, and `isStill` is false for a hold that jumps before its end between two different values.
- [ ] **Step 2:** Run them; they fail. Write it in `logic/ease/plain.ts` (`progress`, `split`, `mirror`, `jumps`, `corner`, and `params.at`, so the popover gets its number). `at` is stored only when it isn't 1. `presetOf` becomes one `deepEqual`. `isStill` asks `corner` instead of naming `hold`. Check that export's speed ramps and sound envelopes read `keyMoments` for it.
- [ ] **Step 3:** `isNewEase` in `workspace/logic/format.versions.ts` counts a hold with `at`.
- [ ] **Step 4:** `keyShapes`: the start of a segment is square when its value waits there (`at` over 0). Its end stays as today.
- [ ] **Step 5:** `corner.grip.ts`, between the handle and the key: a spot on each level the picked segment stands on, none where a key's own spot would be under it. A pull gives `at` (`corner.to`) on whole frames and the level's value in one `GraphEdit`, which `saveEdit` already writes in one step. Shift keeps the larger axis. It says "jumps at 0:04.53" and the value. The line grip asks `corner` which level is under the pointer, and stops using `isStill`.
- [ ] **Step 6:** `SIDE_SWITCHES.hold`: on for any curve with a `corner`, so Hold left and right take Jump away too. `EASE_HELP` says `at`.
- [ ] **Step 7:** Checks pass. READMEs of `project`, `workspace` and `keyframe`. Commit `feat(keyframe): a hold can jump anywhere between its keys`.

### Task 11: Documents, the real app, and closing both stages

**Model:** sonnet for the documents, opus for the tester

- [ ] **Step 1:** Both changelogs, `docs/motion-graphics.md` (Easing and curves), and stage 4 marked done in the spec with its leftovers moved to the README. Commit `docs: the curves graph`.
- [ ] **Step 2:** Prune: read every test added here and delete those that only prove trivial code.
- [ ] **Step 3:** Look for what slipped: numbers in `src/modules/keyframe` outside the config, `ease.kind ===`, `=== "speed"`, a row's name typed by hand, a second list of `EASE_PRESETS`. Each is fixed or has its reason in the report.
- [ ] **Step 4: Ask the user**, then try it in the real app with a fresh agent that hasn't seen the code: one copy, stop at the first driver message, own folders, hidden screen. It goes through the prototype's steps, a clip at 2x, a looping row, a rotation past 180°, a color, a mask's shape, a volume line, undo after each edit, and export against preview on a curve between two equal keys and on a hold that jumps in the middle.
- [ ] **Step 5:** The same run does **stage 3's retest**, which is still owed: Alt+←/→ held down, clip headers that stay while rows scroll, the shortest timeline, and the view following the playhead while stepping.
- [ ] **Step 6:** Fix what it finds, reviewed. Then delete both plans in one commit, and both workspaces under `.superpowers/sdd/`.

## Not in this stage

Spring and Steps on the strip, saving your own curves and keys on gradients are stage 5; the graph already draws what `mix` tracks hold, so gradients get their curve for free. Editing several handles at once, snapping a value to another key's, and a graph for fields that jump aren't planned.
