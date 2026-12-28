# Keyframes Stage 2 (Easing) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Easing works on both sides of a key, new animations start and stop smoothly by themselves, and the panel shows and changes the stretch between two keys.

**Architecture:** One pair of functions in `project` reads and writes a segment's two handles; one new command, `keyframe.easeKeys`, uses it. A field says which curve its first key gets, and `keyAt` applies it, so every writer follows. In the panel, one pure function says which segments a selection means, and one list names every action once for the toolbar, the menu, the tooltips and the shortcuts.

**Tech Stack:** TypeScript strict, React 19, Zustand, Zod, Vitest. No native changes, no new dependency.

**Spec:** `docs/superpowers/specs/2026-12-27-keyframes-core-design.md`: "Curves", "One editor for every key command", "One list of actions", "One way to see handles", "Constants", "`keyframe.easeKeys` exactly", "First curves", "Keyframes view", "Selecting, moving, typing", "The curves strip", and "After stage 1".

## Global Constraints

- `CLAUDE.md` binds. Most relevant: 4 (public entry points), 14 and 15 (commands), 18 (tools are thin), 24 (no React state per frame), 27 to 31 (small files, types in `.types.ts`, pure logic in `logic/`, TSDoc), 33 to 35 (kit, tokens, sharp shapes).
- Tests only where rule 3 allows: the document's integrity and playback. The ones below are all of them. Anything else is tried in a throwaway rig outside the repo.
- A project saved before this stage opens, plays and exports exactly as before. Nothing here writes file version 8 by itself: easing gives `bezier` curves.
- **No loose constants.** A number, limit, size, distance or default with a meaning lives in its module's `<name>.config.ts`, in one exported object, and nowhere else. Code and tests read it from there. A reviewer refuses a new `const NAME = 3` in any other file. The only things exported as a `const` elsewhere are what the app's own patterns declare (commands, modules, points) and tables of data (`KEY_ACTIONS`, `EASE_PRESETS`).
- `projectConfig.ease.amount` is 0.42 and `ease.decimals` 4. The preset numbers don't change: `ease` is `0.42, 0, 0.58, 1`.
- Each task updates the READMEs of what it changes, runs `pnpm docs:tree`, and ends with `pnpm typecheck`, `pnpm lint` and `pnpm test` passing. One commit per task on `master`, by path, never pushed, with no co-author or AI line.
- Running the app: one copy at a time, on a hidden screen, with copies of projects, only in the last task.

## Review Focus

1. **F9 with one lonely key**, or on the last key after a Hold: nothing can be eased. A message says so and nothing changes (Task 4).
2. **Easing into a key that follows a Hold, Bounce or Spring** the person put there: it stays unless its own key is selected too (Task 4).
3. **Volume, pan, speed and a path's progress** still start even. A fade that eased by itself would be a surprise (Task 3).
4. **Two keys with the same value:** easing them gives a plain Ease that shows once a value changes, not a `value` curve, which would raise the file's version (Task 4).
5. **A selection over several rows**, some with one key, some that jump: each row is judged alone, and rows with no segment are skipped (Tasks 4 and 5).

## Reuse (before anything new)

| Exists                                                                                                   | Becomes                                                                      |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `ease.constants.ts`, `keyframe.constants.ts`, `keyframe.layout.ts` and the numbers loose in both modules | `project.config.ts` and `keyframe.config.ts`                                 |
| `segmentHandles` (`project/logic/handles.ts`)                                                            | gets its other half, `easeOfHandles`                                         |
| `LINEAR_BEZIER`, `HANDLE_DECIMALS` in `keyframe/logic/handles.ts`                                        | gone: `projectConfig.ease.evenHandles` and `ease.decimals`                   |
| The presets' own 0.42 and 0.58                                                                           | built from `projectConfig.ease.amount`                                       |
| "Bring handles between the keys when time would go back", inside `handleEases`                           | `forwardBezier`, used by the drag and by easing                              |
| `presetOrEase` and the check for an unknown id, in `keyframe.ease.commands.ts`                           | `keyframe.guards.ts`, so `keyframe.set` takes preset ids too                 |
| `shortcutOf` in `app/top-bar/app.menu.ts`                                                                | `core`, so tooltips and menus of any module print shortcuts from the binding |
| Actions named by hand in the toolbar, the menu, the keyboard and F9                                      | `KEY_ACTIONS`                                                                |

## File tree

`+` new, `~` changed. The number is the task.

```
CHANGELOG.md, CHANGELOG.es.md              ~ 8
docs/motion-graphics.md                    ~ 8    the Easing row
docs/superpowers/specs/2026-12-27-…design.md ~ 8  stage 2 marked done
CLAUDE.md, docs/modules.md                 ~ 1    the rule: one config file per module
src/app/top-bar/app.menu.ts                ~ 6    shortcutOf leaves for core
src/core/
  index.ts, README.md                      ~ 6
  shell/shell.points.ts                    ~ 6    shortcutOf; matchKeybinding takes anything with a shortcut
  shell/shell.types.ts                     ~ 6    KeyShortcut, which Keybinding extends
src/modules/project/
  index.ts, README.md                      ~ 2 3
  project.config.ts                        + 1 2 3  projectConfig; ease.amount, decimals, evenHandles (2); ease.first (3)
  logic/ease/ease.constants.ts             - 1    to project.config.ts
  logic/ease/*.ts, logic/animate.ts, logic/loops.ts,
    logic/ramp.ts, logic/path.ts, logic/sound.ts ~ 1  read it
  logic/ease.ts                            ~ 2 3  presets built from ease.amount (2); presetEase (3)
  logic/handles.ts                         ~ 2    easeOfHandles
  logic/ease.test.ts                       ~ 2
src/modules/animation/
  animation.types.ts                       ~ 3    KeyField.firstEase
  logic/track.ts                           ~ 3    keyAt gives the first key its curve
  README.md                                ~ 3
src/modules/audio/audio.keys.ts, README.md ~ 3    volume and pan start linear
src/modules/speed/speed.keys.ts, README.md ~ 3    speed starts linear
src/modules/path/path.follow.commands.ts, README.md ~ 3  progress is written linear
src/modules/mask/logic/keys.ts, README.md  ~ 3    a point's first key eases
src/modules/sound/
  sound.lines.ts                           ~ 3    volume lines start linear
  sound.line.types.ts, logic/clipline.ts, logic/trackline.ts,
    ui/lanes/ClipVolumeLine.tsx, ui/lanes/TrackLineLane.tsx, README.md ~ 7  a point's two halves
src/modules/keyframe/
  index.ts, README.md                      ~ 4 5 6 7
  keyframe.config.ts                       + 1 5  keyframeConfig; the panel's room on first opening (5)
  keyframe.constants.ts, keyframe.layout.ts - 1   to keyframe.config.ts
  keyframe.actions.ts                      + 6    KEY_ACTIONS
  keyframe.types.ts                        ~ 4 6 7  KeySide, KeySides, KeyActionSpec; actions
  keyframe.guards.ts                       ~ 4    the "preset or curve" input
  keyframe.ease.commands.ts                ~ 4    easeKeys
  keyframe.edit.commands.ts                ~ 4    keyframe.set takes a preset id
  keyframe.commands.ts, keyframe.mcp.ts    ~ 4    easeKeys, keyframe_ease_keys
  keyframe.commands.test.ts                ~ 3 4
  keyframe.module.ts                       ~ 6    F9, Shift+F9, Ctrl+Shift+F9 from KEY_ACTIONS
  logic/sides.ts                           + 4 7  one side of a key: eased, and its shape
  logic/segments.ts                        + 5    the segments a selection means
  logic/handles.ts                         ~ 2 4  project's constants; forwardBezier
  every other file that holds a number     ~ 1    reads keyframeConfig
  ui/PresetStrip.tsx                       ~ 5    works on segments
  ui/KeyBand.tsx                           ~ 5 7  picked segments thicker; two halves
  ui/KeyDiamond.tsx                        ~ 7    two halves
  ui/KeyPanel.tsx                          ~ 5    height on first opening
  ui/PanelToolbar.tsx                      ~ 6    ease buttons, made from KEY_ACTIONS
  ui/key.menu.hook.ts                      ~ 5 6  "Curve between keys"; made from KEY_ACTIONS
  ui/panel.actions.hook.ts                 ~ 5 6  curves go to segments; easing
  ui/panel.keys.hook.ts                    ~ 6    shortcuts from KEY_ACTIONS
```

The three old constants files go; nothing else is removed.

---

### Task 1: One config file per module

**Files:** `keyframe/keyframe.config.ts` and `project/project.config.ts` (new), the files that hold loose numbers in both modules, `CLAUDE.md`, `docs/modules.md`, both READMEs. Removed: `keyframe/keyframe.constants.ts`, `keyframe/keyframe.layout.ts`, `project/logic/ease/ease.constants.ts`.

**Interfaces — produces:** one object per module, grouped by what it is about, each entry with a one-line reason:

```ts
// keyframe.config.ts
export const keyframeConfig = {
  panel: {
    headerWidth: 262,
    rowHeight: 24,
    groupHeight: 22,
    height: 240,
    minHeight: 150,
    keepAbove: 90,
    toolbarHeight: 30,
    stripHeight: 46,
    fitMargin: 24,
    zoomPerPixel: 0.002,
  },
  graph: {
    padding: 26,
    keyRadius: 5,
    handleRadius: 5,
    pickSlack: 3,
    samplePx: 2,
    gridMinPx: 48,
    gridSteps: [1, 2, 5, 10, 30, 60, 300, 600],
    rangeSamples: 64,
    colors: [/* tokens */],
  },
  motionPath: { samples: 120 },
  thumb: { samples: 40, width: 42, height: 24 },
  stretch: { least: 0.01 },
  tools: { maxSamples: 1000 },
} as const;
// project.config.ts: `ease` (what ease.constants.ts holds, same values), and the numbers now loose
// in logic/animate.ts, loops.ts, keys.ts, ramp.ts, path.ts and LEVEL_SAMPLING of sound.ts
export const projectConfig = {
  ease: {/* … */},
  keys: {/* … */},
  speed: {/* … */},
  sound: {/* … */},
} as const;
```

- [ ] **Step 1:** List them: `grep -rnE '^(export )?const [A-Z][A-Z0-9_]+' src/modules/keyframe src/modules/project`, and the numbers with a meaning written inside code (sizes in JSX and SVG, thresholds, sample counts).
- [ ] **Step 2:** Move each one, with its value and its reason unchanged. `config` imports nothing from its module, so nothing goes in circles. Another module that needs one gets it from the owner's `index.ts`, as it does now.
- [ ] **Step 3:** What stays where it is, because it isn't a setting: the fixed numbers of a formula (Bounce and Elastic in `named.ts`), names and tables of data (`KEY_PATHS`, `EASE_PRESETS`, the kinds and their ranges in `EASE_KINDS`), the ranges and defaults that are part of the file format in the schemas, and 0, 1 and 2 where they only count or halve.
- [ ] **Step 4:** `docs/modules.md` gets the file `<name>.config.ts` in the anatomy and the suffix table, in place of `.layout.ts`. `CLAUDE.md` gets the rule, in Code: "A module's constants live in one place, `<name>.config.ts`, as one exported object (`keyframeConfig`). No loose ones in other files; a module that doesn't have it yet gets it when it is next changed."
- [ ] **Step 5:** No value changes, so no test changes. Checks, commit: `refactor(keyframe): constants live in one config per module`.

### Task 2: Reading and writing a segment's handles

**Files:** `project/logic/handles.ts`, `project/project.config.ts`, `project/logic/ease.ts`, `project/logic/ease.test.ts`, `project/index.ts`, `project/README.md`, `keyframe/logic/handles.ts`

**Interfaces — produces** (exported from `@/modules/project`):

```ts
// project.config.ts, in `ease`:
//   amount: 0.42   how far a key's handle reaches into the segment when it is eased
//   decimals: 4    what a handle's numbers are rounded to
//   evenHandles    where the handles of an even move sit, for a change of 1:
//                  out { x: 1/3, v: 1/3 }, in { x: 2/3, v: -1/3 }
/** The curve these handles make: a `bezier`, or a `value` curve when the value doesn't change. */
export function easeOfHandles(handles: SegmentHandles, change: number): KeyEase;
```

- [ ] **Step 1:** In `ease.test.ts`, add and see fail:

```ts
it("gives back the curve its handles came from", () => {
  for (const { ease } of EASE_PRESETS.filter(({ ease }) => ease.kind === "bezier")) {
    for (const change of [1, -200]) {
      expect(easeOfHandles(segmentHandles(ease, change)!, change)).toEqual(ease);
    }
  }
  const handles = { out: { x: 0.2, v: 30 }, in: { x: 0.8, v: 30 } };
  expect(easeOfHandles(handles, 0)).toEqual({ kind: "value", x1: 0.2, v1: 30, x2: 0.8, v2: 30 });
});
it("keeps the numbers saved projects have for Ease", () => {
  const ease = EASE_PRESETS.find(({ id }) => id === "ease")!.ease;
  expect(ease).toEqual({ kind: "bezier", x1: 0.42, y1: 0, x2: 0.58, y2: 1 });
});
```

- [ ] **Step 2:** Write `easeOfHandles`: every number through `roundTo(…, projectConfig.ease.decimals)`, never `-0`; "doesn't change" is `Math.abs(change) < ZERO_CHANGE`. `in.v` counts from the right key, as `segmentHandles` gives it.
- [ ] **Step 3:** Build `in`, `out` and `ease` in `EASE_PRESETS` from `projectConfig.ease.amount` (`1 - 0.42` needs rounding: `presetOf` compares exactly). In `keyframe/logic/handles.ts`, `LINEAR_BEZIER` goes: `bezierOf(undefined)` gives that curve, from `easeOfHandles(projectConfig.ease.evenHandles, 1)`. Drop `HANDLE_DECIMALS` for `projectConfig.ease.decimals`.
- [ ] **Step 4:** Checks, README, commit: `feat(project): a segment's handles can be written as well as read`.

### Task 3: New animations start smooth

**Files:** `animation/animation.types.ts`, `animation/logic/track.ts`, `project/logic/ease.ts`, `project/project.config.ts`, `project/index.ts`, `audio/audio.keys.ts`, `sound/sound.lines.ts`, `speed/speed.keys.ts`, `path/path.follow.commands.ts`, `mask/logic/keys.ts`, `keyframe/keyframe.commands.test.ts`, READMEs of each

**Interfaces — produces:**

- `projectConfig.ease.first`: `"ease"`, the preset a new animation starts with.
- `KeyFieldBase.firstEase?: EasePresetId`, "The preset its first key gets. Missing means `projectConfig.ease.first`."
- `presetEase(id: EasePresetId): KeyEase` from `@/modules/project`: the curve of a preset.

- [ ] **Step 1:** In `keyframe.commands.test.ts`, add and see fail:

```ts
it("a new animation eases, and a sound's starts even", async () => {
  const curves = async (ownerId: string, path: string, ease?: KeyEase) => {
    await run(bus().run(setKey, { ownerId, path, at: 0, value: 0, ease }));
    await run(bus().run(setKey, { ownerId, path, at: S, value: -10 }));
    return keysOf(ownerId, path).map((key) => presetOf(key.ease));
  };
  expect(await curves(pictureClip, "transform.x")).toEqual(["ease", "ease"]);
  expect(await curves(soundClip, "sound.volumeDb")).toEqual(["linear", "linear"]);
  expect(await curves(pictureClip, "transform.y", { kind: "hold" })).toEqual(["hold", "hold"]);
});
```

The names of the clips and helpers are the test file's own.

- [ ] **Step 2:** In `keyAt`: a track still without keys, that isn't `step`, gets `ease`, else the curve of `field.firstEase`, else that of `projectConfig.ease.first`. Linear is stored as no curve at all, as today, so sound projects save the same text.
- [ ] **Step 3:** `firstEase: "linear"` on clip volume and pan, the track and master volume lines, and speed. `path.attach` passes `ease: { kind: "linear" }` on its first key. `keyInto` in `mask` gives a new track's first key the same curve. Whole shapes from `mask.convert` and `automask.toPath` stay as they are.
- [ ] **Step 4:** Read every other place that makes a first key (`grep -rn 'keyAt(\|emptyTrack(\|writeKey('`): `keyframe.writeSpan` stays linear, and paste keeps the copied curves. Tests that key a new field and expect an even move pass `ease: { kind: "linear" }`; no expected value is changed to fit.
- [ ] **Step 5:** `keyframe.set`'s and `setMany`'s descriptions say it: a field's first key eases, or moves evenly for volume, pan and speed. Checks, commit: `feat(animation): new animations ease by themselves`.

### Task 4: Easing into and out of keys

**Files:** `keyframe/logic/sides.ts` (new), `keyframe/logic/handles.ts`, `keyframe/keyframe.types.ts`, `keyframe/keyframe.guards.ts`, `keyframe/keyframe.ease.commands.ts`, `keyframe/keyframe.edit.commands.ts`, `keyframe/keyframe.commands.ts`, `keyframe/keyframe.mcp.ts`, `keyframe/keyframe.commands.test.ts`, `keyframe/index.ts`, `keyframe/README.md`

**Interfaces**

- Consumes: `segmentHandles`, `easeOfHandles`, `projectConfig.ease.evenHandles`, `projectConfig.ease.amount` (Task 2); `editKeys`.
- Produces:

```ts
export type KeySide = "in" | "out"; // keyframe.types.ts
// logic/sides.ts
/** The track with the picked keys eased on these sides, and how many segments could be eased. */
export function easeTrack(track: KeyTrack, picked: ReadonlySet<string>, sides: readonly KeySide[], amount: number): { track: KeyTrack; segments: number };
/** The bezier with both handles brought between the keys when time would go back. */
export function forwardBezier(bezier: Bezier): Bezier;
// keyframe.easeKeys / keyframe_ease_keys
{ keys: KeyRef[]; side?: "in" | "out" | "both" /* both */; amount?: number /* 0 to 1, projectConfig.ease.amount */ } // returns { eased }, segments
```

- [ ] **Step 1:** Tests in `keyframe.commands.test.ts`, on a track with keys k1, k2, k3 that move evenly; see them fail:

```ts
describe("keyframe.easeKeys", () => {
  it("eases both sides of a middle key, and one side of the ends");
  // both on k2: k1.ease = (1/3, 1/3, 0.58, 1), k2.ease = (0.42, 0, 2/3, 2/3), rounded to 4 decimals.
  // both on k1: only k1.ease changes. both on k3: only k2.ease changes. k3 never gets a curve.
  it("gives exactly the preset Ease between two eased neighbors"); // presetOf(k1.ease) === "ease"
  it("leaves a hold that isn't one of the keys, and replaces its own"); // k1 hold: in on k2 keeps it; both on k1, k2 gives Ease
  it("eases two equal values with a plain curve"); // kind "bezier", never "value"
  it("fails with keyframe.nothing_to_ease and changes nothing"); // one lonely key; only `step` tracks
});
```

- [ ] **Step 2:** `easeTrack`, by the spec's rules. Out: `out = { x: amount, v: 0 }` on the key's own segment. In: `in = { x: 1 - amount, v: 0 }` on the segment before. The other handle stays. A curve without handles that isn't linear is replaced, from `projectConfig.ease.evenHandles`, only when the key that owns it is picked; otherwise it is skipped and not counted. Handles are read for a change of 1, except a `value` curve, read for its own change (so equal values never make a `value` curve). `step` tracks give 0 segments.
- [ ] **Step 3:** Easing only one side of a key between two others drops its `smooth`: its handles aren't in line any more.
- [ ] **Step 4:** Move the clamping inside `handleEases` to `forwardBezier`, and use it in both.
- [ ] **Step 5:** The command, undoable, through `editKeys`. It counts segments over every track and fails with `keyframe.nothing_to_ease` when there are none: "Nothing to ease here: a key needs another key beside it, and a hold, bounce or spring changes only with its own key selected." The tool is `commandTool(easeKeys, { name: "keyframe_ease_keys" })`.
- [ ] **Step 6:** `presetOrEase` moves to `keyframe.guards.ts`, and the failure for an id that doesn't exist with it; `keyframe.set`'s `ease` takes a preset id too, with `keyframe.unknown_curve` for one that doesn't exist.
- [ ] **Step 7:** Checks, README, commit: `feat(keyframe): keys ease on both sides`.

### Task 5: The strip changes the stretch between keys

**Files:** `keyframe/logic/segments.ts` (new), `keyframe/ui/PresetStrip.tsx`, `keyframe/ui/KeyBand.tsx`, `keyframe/ui/panel.actions.hook.ts`, `keyframe/ui/key.menu.hook.ts`, `keyframe/ui/KeyPanel.tsx`, `keyframe/keyframe.config.ts`, `keyframe/index.ts`, `keyframe/README.md`

**Interfaces — produces** (`logic/segments.ts`):

```ts
/** On one track: the ids of the left keys of the segments the picked keys mean. */
export function pickedSegments(track: KeyTrack, picked: ReadonlySet<string>): string[];
/** The same over a selection, as references to those left keys. */
export function selectedSegments(ownerOf: OwnerOf, selection: readonly KeyRef[]): KeyRef[];
```

- [ ] **Step 1:** `pickedSegments`, each row alone:

| Picked                     | Segments               |
| -------------------------- | ---------------------- |
| k2, k3 (neighbors)         | k2 to k3               |
| k2                         | k2 to k3               |
| the last key alone         | the one before it      |
| k1 and k3, with k2 between | k1 to k2, and k3 to k4 |
| k1, k2 and k4 (the last)   | k1 to k2               |
| a `step` track, or one key | none                   |

- [ ] **Step 2:** `KeyActions.ease` and the strip run `keyframe.setEase` on `selectedSegments`; the marked preset is the one those segments share. The strip is off when there are none. Its title is **Between keys:** and the menu's submenu **Curve between keys**.
- [ ] **Step 3:** `KeyBand` draws the segments in `pickedSegments` thicker (`bg-mark`) than the rest; both heights are in `keyframeConfig.panel` (4 and 2 px).
- [ ] **Step 4:** With the timeline at its default height, the first opening keeps the strip whole and at least one track in view; today it covers every track and cuts the strip. A height the person dragged is kept.
- [ ] **Step 5:** Try the table in the rig, through the strip's buttons. Checks, commit: `feat(keyframe): the curves strip works on the stretch between keys`.

### Task 6: One list of actions, and the easing keys

**Files:** `core/shell/shell.types.ts`, `core/shell/shell.points.ts`, `core/index.ts`, `core/README.md`, `app/top-bar/app.menu.ts`, `keyframe/keyframe.actions.ts` (new), `keyframe/keyframe.types.ts`, `keyframe/keyframe.module.ts`, `keyframe/ui/PanelToolbar.tsx`, `keyframe/ui/key.menu.hook.ts`, `keyframe/ui/panel.actions.hook.ts`, `keyframe/ui/panel.keys.hook.ts`, `keyframe/README.md`

**Interfaces — produces:**

```ts
// core
export interface KeyShortcut {
  key: string;
  mod?: boolean;
  shift?: boolean;
  alt?: boolean;
} // Keybinding extends it
export function shortcutOf(shortcut: KeyShortcut): string; // "Ctrl+Shift+F9"
export function matchKeybinding<T extends KeyShortcut>(
  bindings: readonly T[],
  event: KeyboardEvent,
): T | undefined;
// keyframe.types.ts
export interface KeyActionSpec {
  id: string;
  label: string;
  /** The tooltip, without the shortcut, which is added from `shortcuts`. */
  hint: string;
  icon: LucideIcon;
  shortcuts?: readonly KeyShortcut[];
  /** What must be there for it to be on. */
  needs?: "selection" | "rows";
  run(actions: PanelActions): void;
}
```

- [ ] **Step 1:** Move `shortcutOf` to `core` and widen `matchKeybinding`. The app's menu prints the same text as before.
- [ ] **Step 2:** `KEY_ACTIONS`, each action once: add key, smooth handles, ease, ease into, ease out of, copy, paste, delete, reverse, select all, fit. The toolbar, the menu, the tooltips and `panel.keys.hook.ts` read it by id; none keeps a label, an icon or a key of its own.

| Action      | Label           | Shortcut      | Tooltip                                               |
| ----------- | --------------- | ------------- | ----------------------------------------------------- |
| ease        | Ease            | F9            | Slow down into and out of the selected keys           |
| ease into   | Ease into key   | Shift+F9      | The move slows down as it reaches the selected keys   |
| ease out of | Ease out of key | Ctrl+Shift+F9 | The move starts slowly as it leaves the selected keys |

- [ ] **Step 3:** The three easing keys are app keybindings made from the same entries, running `keyframe.easeKeys`. The rules of today's F9 stay: nothing in Normal, only sound keys on the Sound page, nothing on a page without a timeline, and never while typing or in a dialog.
- [ ] **Step 4:** The rule of the last fixes stays, and the rig shows it: one Delete does one thing, and Ctrl+C and Ctrl+V reach the clips when the panel doesn't have the shortcuts.
- [ ] **Step 5:** Checks, commit: `feat(keyframe): easing buttons and keys, from one list of actions`.

### Task 7: Diamonds that show their curves

**Files:** `keyframe/logic/sides.ts`, `keyframe/keyframe.types.ts`, `keyframe/ui/KeyDiamond.tsx`, `keyframe/ui/KeyBand.tsx`, `keyframe/index.ts`, `keyframe/README.md`, `sound/sound.line.types.ts`, `sound/logic/clipline.ts`, `sound/logic/trackline.ts`, `sound/ui/lanes/ClipVolumeLine.tsx`, `sound/ui/lanes/TrackLineLane.tsx`, `sound/README.md`

**Interfaces — produces:**

```ts
export type SideShape = "straight" | "eased" | "hold";
export interface KeySides {
  in: SideShape;
  out: SideShape;
}
/** How the value arrives at the key at `i` and how it leaves it. Exported for modules that draw keys. */
export function keySides(track: KeyTrack, i: number): KeySides;
```

- [ ] **Step 1:** `keySides`. The left half reads the segment before, the right half the key's own.

| The segment                                                                                                      | That half |
| ---------------------------------------------------------------------------------------------------------------- | --------- |
| none (before the first, after the last), or linear                                                               | straight  |
| a `bezier` whose handle on that side lies on the straight line (within `keyframeConfig.diamond.straight`, 0.001) | straight  |
| any other curve that moves                                                                                       | eased     |
| `hold`, `steps`, or a `step` track                                                                               | hold      |

- [ ] **Step 2:** `KeyDiamond` takes `sides?: KeySides` in place of `eased` and `step`, and draws one small SVG path: a triangle for straight, one curved inwards for eased, a square half for hold. The size on screen, the area to press, `data-key-ref`, the colors and the 40 % outside the clip stay as they are. The drags move the element with `transform`, so the shape goes inside it.
- [ ] **Step 3:** The volume lines' points in `sound` use it as well: `eased: boolean` becomes `sides: KeySides`.
- [ ] **Step 4:** Checks, commit: `feat(keyframe): diamonds show how the value arrives and leaves`.

### Task 8: Documents and the check in the app

**Files:** `CHANGELOG.md`, `CHANGELOG.es.md`, `docs/motion-graphics.md`, the spec, this plan

- [ ] **Step 1:** Changelogs in both languages: easing on both sides with its keys, new animations that ease by themselves (and that volume, pan and speed don't), the strip between keys, the diamonds, `keyframe_ease_keys`, and preset ids in `keyframe_set`. In `docs/motion-graphics.md`, Easing goes from 50 to 65 and loses its first gap. The spec says stage 2 is done.
- [ ] **Step 2:** Delete tests of this stage that only prove trivial code, and say which.
- [ ] **Step 3:** One review of the whole stage by a fresh reviewer on the most capable model.
- [ ] **Step 4:** One fresh agent tries it in the app, one copy at a time, on a hidden screen, with copies of projects: animate a clip from nothing and see it ease; F9, Shift+F9 and Ctrl+Shift+F9 on first, middle and last keys; the strip on two keys, one key and several rows; a Hold that stays; a volume fade that stays even; undo of each. It compares frames and sound of two older projects with the version before this stage: they must be identical.
- [ ] **Step 5:** Fix what it finds, run the checks once more, delete this plan, and tell the user what was checked and what wasn't.

## Calls made here, open to change

1. **Button names.** The design said "Ease in" and "Ease out" for a key's sides. The strip already uses those names for whole curves, where they mean the opposite: the curve Ease in is slow at the start, while easing into a key is slow at the end. So the buttons say **Ease into key** and **Ease out of key**.
2. Easing one side of a smooth key makes it a corner (Task 4, step 3).
3. With several keys picked, a last key standing alone adds nothing; alone, it means the segment before it (Task 5).
4. The graph keeps its own handle code until stage 4, which rewrites it.
5. Only `keyframe` and `project` move to a config file here. The other modules follow when they are next changed, or in a task of their own.
