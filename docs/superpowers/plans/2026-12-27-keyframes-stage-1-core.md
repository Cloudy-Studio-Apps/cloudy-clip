# Keyframes Stage 1 (Core) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keys live in one extensible core: adding a key no longer changes the motion, new kinds of curve, value and loop exist in the data, anything can hold keys (clips, track and master volume lines), and animated pen masks are fast.

**Architecture:** `project` keeps the data and the maths, with one table per thing that varies (`EASE_KINDS`, `BLENDS`, `LOOPS`). A new core module `animation` (requires only `project`) says who holds keys and what can be keyed, and is the one way to write them. `element`, `audio`, `speed`, `tint`, `mask` and `sound` declare fields and owners there; `keyframe` keeps the commands, tools and panel.

**Tech Stack:** TypeScript strict, React 19, Zod 4, Immer, Zustand, Vitest. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-27-keyframes-core-design.md` (read "The data", "The `animation` module" and "Patterns, constants and reuse" before any task).

## Global Constraints

- Commits carry **no** `Co-Authored-By` and no Claude or AI attribution. Work on `master`. Never push.
- Another session may be editing this repo: `git add` only the files of your task, by path. Never `git add -A`, `git stash` or `git checkout .`.
- The user's dev server may be running on :1420 and :7420. Don't stop or restart it.
- A task is done when `pnpm typecheck`, `pnpm lint` and `pnpm test` pass. Run them in parallel.
- Rule 3: tests only for the kernel and the integrity of the document. Only the tests named here are added.
- Rules 4, 5, 9: public entry points only; `ui` imports only React; `requires` lists exactly what is used.
- Rules 28, 29, 31: dotted file names; every `type` and `interface` in a `.types.ts`; TSDoc on every export of an `index.ts`, every command and every tool.
- Files stay near 200 lines or fewer.
- No number with a meaning inside code: it gets a name and a one-line reason, in the home the spec's Constants table gives it.
- Times are integer microseconds. Every edit is one undo step. No React state per frame (rule 24).
- Nothing in `project` may need the kernel to play a value.
- Error codes: `animation.owner_not_found`, `animation.not_keyable`, `animation.key_not_found`, `animation.invalid_value` replace `keyframe.clip_not_found`, `keyframe.not_keyable`, `keyframe.not_found`, `keyframe.invalid_value`.
- No migrations or second names for what is renamed or removed. Old **projects** still open and play the same, because the format only grows.
- Update the README of each module you touch, in the same task, in the [README template](../../modules.md#readme-template).

## Review Focus

1. A project saved before this change, with a pen mask animated point by point, opens, plays the same, and its points can still be edited, added and removed (Task 14).
2. A project saved after adding keys in the middle of strong curves reopens with every key track. Rounding in a cut must never make the file check drop one (Tasks 3 and 7).
3. Two keys on the same time, which moving keys against a clip's edge already allows, still read and still open (Tasks 6 and 7).
4. Drawing volume up to a clip's very end is accepted, as today (Task 10).
5. Undoing the creation of a volume point, or deleting its track, while the point is selected leaves no selected key that isn't there (Task 13).

## Different from the spec, on purpose

- **Left for the stage that first uses them**, so nothing lands unused: `firstEase`, `EASE_AMOUNT`, `easeOfHandles` (2), `quiet`, `VALUE_CELLS`, `KEY_ACTIONS` (2 and 3), `GRAPH_VIEWS` and the graph's own `blend` checks (4), `conform`, `GRADIENT_STOPS`, `easePresets` (5).
- `keyTolerance` takes a frame's length, not a format, so `KeyOwner.frame` can use it too.
- `KeyOwner` gets `afterWrite?`. The clip owner runs its targets' `afterWrite` there, so `write` doesn't need to know what a target is.
- `EaseKind.split` takes `change: number | undefined`: undefined means "not a number track".
- A mask's fields are named like a grade's: `Mask 1 · Feather`, so two masks don't show the same names.

## Tasks

| #   | Task                                         | Depends on | Suggested model |
| --- | -------------------------------------------- | ---------- | --------------- |
| 1   | Shared helpers in `core` and `ui`            | —          | sonnet          |
| 2   | Shared helpers and paths in `project`        | 1          | sonnet          |
| 3   | Kinds of curve                               | 2          | opus            |
| 4   | Kinds of value and loops, and the export     | 3          | opus            |
| 5   | Editing tracks without changing the motion   | 4          | opus            |
| 6   | The fast reader                              | 4          | opus            |
| 7   | Project file version 8                       | 5          | sonnet          |
| 8   | The `animation` module                       | 5          | opus            |
| 9   | Fields declared in `animation`               | 8          | opus            |
| 10  | Keys named by owner, and the commands        | 9          | opus            |
| 11  | Clear names and values                       | 10         | sonnet          |
| 12  | The panel on owners                          | 11         | sonnet          |
| 13  | Volume lines as owners                       | 12         | opus            |
| 14  | One track for a mask's shape                 | 10, 6      | opus            |
| 15  | Auto mask to one track, and the mask's UI    | 14         | sonnet          |
| 16  | Docs, pruning tests and the check in the app | all        | opus (fresh)    |

## Files

`C` new, `M` changed, `D` removed, `>` moved. The number is the task.

```
src/core/
  math/math.ts                              C 1    clamp, clamp01, lerp, roundTo
  objects/objects.ts                        C 1    isPlainObject
  shell/shell.typing.ts                     C 1    isTyping
  index.ts, README.md                       M 1
src/app/app.keybindings.ts                  M 1
src/app/bootstrap.ts                        M 8
src/ui/lib/drag.ts, lib/drag.types.ts       C 1    startDrag, DRAG_PX
src/ui/index.ts, README.md                  M 1

src/modules/project/
  project.types.ts                          M 3 4  KeyValue, KeyEase, EasePart, KeyLoop, KeyTrack
  index.ts, README.md                       M 2-7 14
  logic/key.paths.ts                        C 2    KEY_PATHS, isUnder
  logic/content.ts                          M 2    keyTimeAt, keyTolerance
  logic/animate.ts, animate.test.ts         M 2 4 6  clipShownAt; trackValue, keyMoments, isStill; animatedClip
  logic/keys.ts, keys.test.ts               M 2 3 5  bends, setAnimation; writeKey, writeSpan, scaleTrack
  logic/bezier.ts                           M 2    splitCubic
  logic/ramp.ts, sound.ts, follow.ts        M 2    KEY_PATHS; LEVEL_SAMPLING
  logic/fields.ts, grade.ts,
    grade.validate.ts                       M 1    core's isPlainObject
  logic/ease/ease.types.ts                  C 3    EaseKind, SegmentHandles
  logic/ease/ease.constants.ts              C 3
  logic/ease/kinds.ts                       C 3    EASE_KINDS
  logic/ease/{plain,bezier,named,value,
    spring,steps,curve,cubic}.ts            C 3
  logic/ease.ts, ease.test.ts               M 3    easeProgress, easeValue, splitEase, mirrorEase, presetOf
  logic/handles.ts                          C 5    segmentHandles
  logic/blend.ts, logic/loops.ts            C 4    BLENDS; LOOPS
  logic/plan.ts                             C 6    the tree of tracks and its cache
  logic/keys.schema.ts                      M 3 7  keyEase from the table; keyTrackSchema
  logic/mask.ts, mask.test.ts               M 5 14 scaleTrack; isShapeTrack

src/modules/animation/                      C 8    NEW core module
  index.ts, README.md, animation.ref.ts, animation.module.ts, animation.types.ts, animation.points.ts
  animation.registry.ts                            owners and their cache
  animation.clip.ts                                the owner kind "clip"
  animation.guards.ts                              requireOwner, requireField, requireKey, VALUE_CHECKS
  animation.write.ts, animation.write.test.ts
  animation.edit.ts                                editKeys
  logic/define.ts, logic/field.ts, logic/track.ts  defineKey…, keyField, keyAt, emptyTrack

src/modules/element/
  element.keys.ts                           C 9
  element.module.ts, element.commands.ts    M 9    (withoutTracks → animation in setProps, resetProps)
  element.commands.test.ts                  M 9
  element.types.ts, element.registry.ts     M 9 11 PropUi.wrap; names
  logic/names.ts                            C 11   full names of fields
  logic/display.ts                          > 11   from inspector/logic
  logic/{values,paths,apply,animated}.ts    M 1
  index.ts, README.md                       M 1 9 11
src/modules/keyframe/
  keyframe.fields.ts, keyframe.write.ts     D 9
  keyframe.points.ts                        D 9    (comes back in stage 5)
  keyframe.guards.ts                        M 9 10 only the Zod inputs stay
  keyframe.module.ts, index.ts, README.md   M 9 10 12
  keyframe.{edit,ease,clipboard}.commands.ts, keyframe.commands.ts,
    keyframe.span.command.ts, keyframe.mcp.ts,
    keyframe.commands.test.ts               M 9 10
  keyframe.scale.command.ts                 C 10
  keyframe.constants.ts                     C 10   MAX_SAMPLES
  keyframe.types.ts                         M 9 10 12
  keyframe.graph.types.ts                   C 12
  keyframe.view.store.ts                    M 10 12
  logic/format.ts                           C 11
  logic/{graph,handles,motion,moves,picking,range,scope,snap,stretch}.ts   M 1 10 12
  ui/ClipGroup.tsx                          > 12   to OwnerGroup.tsx
  ui/{box,curve,handle,key,motion,stretch}.gesture.ts, ui/KeyPanel.tsx,
    ui/panel.keys.hook.ts, ui/panel.actions.hook.ts                        M 1 10 12
  ui/{KeyAction,KeyBand,KeyControls,ClipBadge,PropertyRow,PanelToolbar,PresetStrip,
    CurveGraph,MotionPath,StretchBracket}.tsx, ui/{curve.draw,curve.pointer.hook,
    key.menu.hook,panel.rows.hook,snap.hook}.ts                            M 10 12
src/modules/audio/      audio.keys.ts, audio.module.ts, audio.commands.ts, audio.menu.ts,
                        ui/sound.edit.hook.ts, ui/AudioSections.tsx, ui/GainBadge.tsx, README.md   M 2 9 10
src/modules/speed/      speed.keys.ts, speed.module.ts, logic/retime.ts, ui/speed.edit.hook.ts,
                        ui/SpeedFields.tsx, speed.commands.test.ts, README.md                      M 2 9 10
src/modules/tint/       tint.keys.ts, tint.module.ts, tint.key.patch.ts, tint.guards.ts,
                        logic/versions.ts, tint.commands.test.ts, README.md                        M 2 9 10
src/modules/path/       path.follow.commands.ts, ui/PathOverlay.tsx, README.md                     M 1 2 10
src/modules/transform/  transform.group.ts, transform.commands.ts, README.md                       M 2 5 9
src/modules/composition/logic/resize.ts     M 5
src/modules/inspector/  ui/clip.values.hook.ts, ui/props.live.hook.ts, logic/live.ts               M 1 2
                        ui/controls/NumberControl.tsx, SliderControl.tsx, controls.range.ts        M 11
src/modules/subtitle/logic/overrides.ts     M 1
src/modules/export/     logic/mixdown.ts, logic/mixdown.test.ts, logic/envelope.ts, README.md      M 2 4
src/modules/preview/logic/line.ts           M 2
src/modules/workspace/  logic/format.ts, logic/format.test.ts, README.md                           M 2 7
src/modules/mask/
  mask.keys.ts, mask.module.ts              M 9 14
  mask.commands.ts, mask.points.commands.ts, logic/keys.ts, mask.commands.test.ts                  M 2 14
  ui/MaskFields.tsx, ui/MaskPathPoints.tsx, ui/mask.paint.ts, README.md                            M 1 14 15
src/modules/automask/   automask.path.commands.ts, automask.commands.test.ts,
                        ui/picking.keys.hook.ts, README.md                                         M 1 15
src/modules/sound/
  sound.lines.ts                            C 13
  sound.line.commands.ts, sound.clipline.commands.ts                                               D 13
  sound.line.commands.test.ts               > 13   to sound.lines.test.ts
  sound.module.ts, sound.mcp.ts, sound.automation.ts, sound.types.ts, sound.store.ts,
    sound.line.types.ts, README.md          M 13
  sound.tools.commands.ts (+ test), sound.loudness.ts                                              M 2 10
  logic/{automation,trackline,clipline,level}.ts                                                   M 2 13
  ui/lanes/{ClipLineKeys,ClipVolumeLine,TrackLineLane}.tsx, ui/lanes/trackline.stroke.ts           M 1 2 10 13
Test setups that load elementModule         M 9    also load animationModule (18 files, listed in Task 9)
CLAUDE.md, docs/modules.md, docs/architecture.md, docs/motion-graphics.md, CHANGELOG.md, CHANGELOG.es.md   M 16
```

---

### Task 1: Shared helpers in `core` and `ui`

No change in behavior, but for two small ones: a curve handle starts dragging at 3 px (was 2), and Escape cancels the panel's box selection.

**Files:** Create `src/core/math/math.ts`, `src/core/objects/objects.ts`, `src/core/shell/shell.typing.ts`, `src/ui/lib/drag.ts`, `src/ui/lib/drag.types.ts`. Modify the files marked 1 above.

**Interfaces — Produces (from `@/core`):**

```ts
export function clamp(value: number, min: number, max: number): number;
export function clamp01(value: number): number;
export function lerp(a: number, b: number, p: number): number;
/** Rounded to `decimals` places. */
export function roundTo(value: number, decimals: number): number;
export function isPlainObject(value: unknown): value is Record<string, unknown>;
/** Whether a key event comes from a field the user is typing in. */
export function isTyping(target: EventTarget | null): boolean;
```

**Interfaces — Produces (from `@/ui`):**

```ts
/** How far the pointer goes before a press is a drag, in px. */
export const DRAG_PX = 3;
export function startDrag(options: DragOptions): void;

export interface DragOptions {
  /** The press that starts it. */
  event: Pick<PointerEvent, "clientX" | "clientY">;
  /** Px before the press is a drag. Default `DRAG_PX`; 0 drags from the first move. */
  threshold?: number;
  /** Calls `onMove` at most once per animation frame; the last move is always delivered before `onEnd`. */
  perFrame?: true;
  onMove(dx: number, dy: number, event: PointerEvent): void;
  /** The release. `dragged` is false for a press that never passed the threshold. */
  onEnd(dragged: boolean, event: PointerEvent): void;
  /** Escape, or the system took the pointer. */
  onCancel?(): void;
}
```

- [ ] **Step 1:** Write the three `core` files and export them from `src/core/index.ts` with TSDoc. The body of `isTyping` is the one in `src/app/app.keybindings.ts`.
- [ ] **Step 2:** Replace the six copies of `isTyping`: `app.keybindings.ts`, `keyframe/ui/panel.keys.hook.ts`, `sound/ui/lanes/ClipLineKeys.tsx`, `automask/ui/picking.keys.hook.ts`, `path/ui/PathOverlay.tsx`, `mask/ui/mask.paint.ts` (`isTextField`, with its callers).
- [ ] **Step 3:** Replace the five copies of `isPlain` with `isPlainObject`: `project/logic/animate.ts`, `fields.ts`, `grade.ts`, `grade.validate.ts` and `element/logic/values.ts`. `element` stops exporting it; `inspector/logic/live.ts`, `subtitle/logic/overrides.ts` and `element/logic/{paths,apply,animated}.ts` import it from `@/core`.
- [ ] **Step 4:** Replace the local `clamp01` and `round` in `project/logic/ease.ts` and `keyframe/logic/handles.ts`. Leave `tint`, `transition`, `audio` and `ui` as they are.
- [ ] **Step 5:** Write `startDrag`. It listens on `window` for `pointermove`, `pointerup`, `pointercancel` and, in the capture phase, `keydown`; Escape stops propagation and cancels. It removes every listener and any pending frame on end and on cancel.
- [ ] **Step 6:** Rebuild `box`, `curve`, `handle`, `key`, `motion` and `stretch` `.gesture.ts` and the divider in `KeyPanel.tsx` on `startDrag`. `box`, `stretch` and the divider use `threshold: 0`; `handle` uses `perFrame`. The option types those gestures take don't change.
- [ ] **Step 7:** Delete `report` from `keyframe/ui/panel.actions.hook.ts` and use core's. Replace the hand-written `clipId|path|keyId` strings in `keyframe` (`KeyPanel.tsx`, `logic/handles.ts` `withEases`, and any other a search for `|${` finds) with `refId`.
- [ ] **Step 8:** Check that nothing is left:

Run: `grep -rn '"TEXTAREA"' src --include='*.ts*'` → only `core/shell/shell.typing.ts`.
Run: `grep -rn 'function isPlain\b\|const isPlain\b\|DRAG_THRESHOLD' src/modules/{project,element,keyframe}` → nothing.

- [ ] **Step 9:** Run typecheck, lint and test. Expected: all pass, no test changed.
- [ ] **Step 10:** Commit: `refactor(core): share typing, drag, clamp and plain-object helpers`

---

### Task 2: Shared helpers and paths in `project`

No change in behavior.

**Files:** Create `project/logic/key.paths.ts`. Modify the files marked 2 above.

**Interfaces — Produces (from `@/modules/project`):**

```ts
/** The key paths code names itself. Any other path comes from a field. */
export const KEY_PATHS = {
  volume: "sound.volumeDb",
  pan: "sound.pan",
  speed: "speed.rate",
  x: "transform.x",
  y: "transform.y",
  rotation: "transform.rotation",
  progress: "follow.progress",
} as const;
/** Whether `path` is `parent` or something inside it: `isUnder("sound.pan", "sound")`. */
export function isUnder(path: string, parent: string): boolean;
/** How close two keys merge: half of a frame, whole microseconds. */
export function keyTolerance(frame: Micros): Micros;
/** The clip's own time at a timeline time brought into the clip. */
export function keyTimeAt(clip: Clip, at: Micros): Micros;
/** The clip as it is at a timeline time brought into the clip. */
export function clipShownAt(clip: Clip, time: Micros): Clip;
/** Whether the way to the next key is anything but a straight line. */
export function bends(key: Pick<Keyframe, "ease">): boolean;
/** Stores the tracks, or removes the field when there are none. The one place that deletes `animation`. */
export function setAnimation(
  holder: { animation?: Record<string, KeyTrack> },
  tracks: Record<string, KeyTrack> | undefined,
): void;
/** How sound that changes over time is read, in preview and export alike. */
export const LEVEL_SAMPLING: { readonly step: Micros; readonly edge: Micros }; // 100_000, 1_000
```

Used by Task 3 inside `project` (not exported from the index): `splitCubic(p0, p1, p2, p3, t): { left: BezierSegment; right: BezierSegment }` in `logic/bezier.ts`.

- [ ] **Step 1:** Add the helpers in the files the tree names. `insertPoint` uses `splitCubic`; the existing path and mask tests cover it.
- [ ] **Step 2:** Replace every copy:
  - `Math.floor(frameDuration(…) / 2)` → `keyTolerance(frameDuration(…))`: `element.commands`, `sound.line.commands` (2), `keyframe` clipboard, ease and edit (2), `mask.commands`, `mask.points.commands`.
  - `contentTime(clip, clampToClip(clip, …))` → `keyTimeAt`; `animatedClip(clip, clampToClip(clip, …))` → `clipShownAt`: the files the first command of Step 5 prints.
  - "ease is not linear" → `bends`: `sound/logic/{automation,clipline,trackline}.ts`, `ClipVolumeLine.tsx`, `keyframe/ui/KeyBand.tsx`, `keyframe/logic/handles.ts`.
  - `delete ….animation` → `setAnimation`: `follow`, `transform.commands`, `element.commands`, `workspace/logic/format` (2), `audio.commands`, `tint.guards`, `tint/logic/versions`, `speed/logic/retime`, `keyframe.write`, `mask.commands`, `mask.points.commands` (2).
- [ ] **Step 3:** `RAMP_PATH`, `VOLUME_PATH`, `VOLUME_KEYS`, `PROGRESS` and the `X` and `Y` of `keyframe/logic/motion.ts` go; their users read `KEY_PATHS`. So do the plain strings in `AudioSections.tsx`, `GainBadge.tsx`, `sound.edit.hook.ts`, `mixdown.ts`, `sound.loudness.ts`, `follow.ts` and `MotionPath.tsx`. `path.startsWith("sound.")`, `"grade."`, `"follow."` and `"transform."` become `isUnder(path, "sound")` and so on. Tool descriptions keep the text.
- [ ] **Step 4:** `STEP` and `EDGE` in `export/logic/envelope.ts` and `preview/logic/line.ts`, and `EASED_STEP` in `sound/logic/automation.ts`, become `LEVEL_SAMPLING`.
- [ ] **Step 5:** Check, then run typecheck, lint and test. No test changes but for `RAMP_PATH` imports.

Run: `grep -rnE 'contentTime\(\w+, clampToClip|animatedClip\([^,]+, clampToClip|/ 2\)' src --include='*.ts*' | grep -E 'clampToClip|frameDuration'` → only the two helpers.
Run: `grep -rn 'delete .*\.animation;' src --include='*.ts' | grep -v test` → only `setAnimation`.

- [ ] **Step 6:** Commit: `refactor(project): one helper for key times, tolerance, paths and removing keys`

---

### Task 3: Kinds of curve

**Files:** Create `project/logic/ease/` as in the tree. Modify `project.types.ts`, `logic/ease.ts`, `logic/ease.test.ts`, `logic/keys.ts` (`mirrorEase` leaves), `logic/keys.schema.ts`, `index.ts`, `README.md`.

**Interfaces — Consumes:** `splitCubic`, `clamp01`.

**Interfaces — Produces:**

```ts
// project.types.ts: KeyEase gains `value`, `spring`, `steps`, `curve`; EasePart, exactly as in the spec.

// logic/ease/ease.types.ts: EaseKind<E>, as in the spec, with
//   split(ease: E, u: number, change: number | undefined): readonly [KeyEase, KeyEase];
export const EASE_KINDS: { [K in KeyEase["kind"]]: EaseKind<Extract<KeyEase, { kind: K }>> };

// logic/ease.ts
export function easeProgress(ease: KeyEase | undefined, u: number): number;
/** The number `u` of the way from `from` to `to`, for every kind, `value` included. */
export function easeValue(ease: KeyEase | undefined, u: number, from: number, to: number): number;
/** The curve of each half when a key is added at `u`. `change` is the segment's on a number track. */
export function splitEase(
  ease: KeyEase | undefined,
  u: number,
  change?: number,
): readonly [KeyEase | undefined, KeyEase | undefined];
export function mirrorEase(ease: KeyEase | undefined): KeyEase | undefined;
```

`ease.constants.ts`: `MIN_PART = 0.001`, `MAX_PARTS = 16`, `FLAT_CHANGE = 0.0001`, `HANDLE_SLACK = 1e-9` (rounding a cut may leave a handle this far past the rule), `STEP_SLACK = 1e-9` (so a jump falls on its own time), `READ_STEPS = 24` (halvings to solve a bezier when reading, as today) and `CUT_STEPS = 50` (when cutting: with 24, a curve that is vertical in the middle ends up off by 0.2% of the move). The spec's 1/3 and 2/3 wait for stage 2, except `LINEAR_BEZIER` in `keyframe/logic/handles.ts`, which stays.

**Rules the signatures don't show**

- Time may not go back: `x1 >= 0`, `x2 <= 1`, `x2 - x1 >= -sqrt(x1 * (1 - x2))`, each with `HANDLE_SLACK`. One function in `cubic.ts` checks it, for `bezier`, `value` and each part of a `curve` on the part's own width.
- `split` for `bezier`: cut `(0,0) (x1,y1) (x2,y2) (1,1)` with `splitCubic` at the parameter where x is `u`, solved with `CUT_STEPS`; scale each half back to 0..1 by its own width and height. When a half's height is under `FLAT_CHANGE`: with a `change`, that half becomes `value` (heights × `change`); without one, `linear`.
- `split` for `value`: the same cut on `(0,0) (x1,v1) (x2,change+v2) (1,change)`. Only x is scaled back; `v1` is from the half's first key and `v2` from its second.
- `split` for `curve`: cut the part that holds `u` and scale the two lists. A cut closer than `MIN_PART` to the end of a part is made at that end. A half that is flat becomes `value` when it is one part and there is a `change`, else `linear`.
- `named`, `spring` and `steps` give themselves twice. `linear`, `hold` and undefined too.
- Don't round the halves: four decimals are only for handles a user drags.
- `steps`: `floor(u * count + STEP_SLACK) / count`, and 1 at `u = 1`. `jumps` gives `1/count … (count-1)/count`; for `curve`, the x where each part but the last ends.
- `keyEase` is a `z.discriminatedUnion("kind", …)` over the table's schemas (checked: refined members keep working, and it converts to JSON Schema).

- [ ] **Step 1: Write the failing tests** in `logic/ease.test.ts`:

```ts
const CURVES: Record<string, KeyEase> = {
  linear: { kind: "linear" },
  ease: { kind: "bezier", x1: 0.42, y1: 0, x2: 0.58, y2: 1 },
  strong: { kind: "bezier", x1: 1, y1: 0, x2: 0, y2: 1 },
  anticipate: { kind: "bezier", x1: 0.36, y1: 0, x2: 0.66, y2: -0.56 },
  overshoot: { kind: "bezier", x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 },
  value: { kind: "value", x1: 0.3, v1: 80, x2: 0.7, v2: -40 },
  curve: { kind: "curve", parts: [
    { x1: 0.1, y1: 0, x2: 0.3, y2: 1.2, x: 0.4, y: 1.2 },
    { x1: 0.6, y1: 1.2, x2: 0.8, y2: 1, x: 1, y: 1 },
  ] },
};
const UNCUTTABLE: KeyEase[] = [
  { kind: "named", name: "bounce" }, { kind: "spring", bounces: 3, decay: 5 }, { kind: "steps", count: 6 },
];

it("runs every kind from 0 to 1", …)   // easeProgress at 0 and 1, closeTo 0 and 1, for all of both lists and hold
it("refuses a curve that goes back in time, a part too thin and too many parts", …)
  // keyEase.safeParse fails for bezier x1 1.2 x2 -0.2; x1 -0.1; a part ending 0.0005 after the last; 17 parts;
  // steps 0, 1.5 and 101; spring bounces 11
it.each(Object.entries(CURVES))("cutting %s changes nothing", (_, ease) => {
  for (const cut of [0.15, 0.5, 0.85]) {
    const middle = easeValue(ease, cut, 0, 100);
    const [left, right] = splitEase(ease, cut, 100);
    for (let i = 0; i <= 50; i++) {
      const u = i / 50;
      const now = u <= cut
        ? easeValue(left, u / cut, 0, middle)
        : easeValue(right, (u - cut) / (1 - cut), middle, 100);
      expect(Math.abs(now - easeValue(ease, u, 0, 100))).toBeLessThan(0.01); // 0.0001 of the change
    }
    for (const half of [left, right]) if (half) expect(keyEase.safeParse(half).success).toBe(true);
  }
});
it("a cut where half of the move comes back to its start keeps the motion", …)
  // anticipate, cut at the u (found by bisection above 0.3) where easeValue is 0: left.kind is "value", same 50 points;
  // without a change, left.kind is "linear"
it("mirrors every curve", …)  // easeValue(mirrorEase(e), u, 100, 0) ≈ easeValue(e, 1 - u, 0, 100) for CURVES
it("jumps on its own time", …) // steps 3: easeProgress at each of EASE_KINDS.steps.jumps(...) is 1/3, 2/3
```

- [ ] **Step 2:** Run `pnpm vitest run src/modules/project/logic/ease.test.ts`. Expected: fails, `easeValue` and `splitEase` don't exist.
- [ ] **Step 3:** Implement the kinds, the table and the four functions. `bounce` and `elastic` move to `named.ts` with their numbers named. The mirror test in `keys.test.ts` moves here.
- [ ] **Step 4:** Run the file again. Expected: pass. The existing `presetOf` tests still pass; `presetOf` gives `"custom"` for the new kinds.
- [ ] **Step 5:** Run typecheck, lint and test. The compiler lists the places that assumed `bezier` or `named`: in the graph and handles, the new kinds behave like `named` until stage 4.
- [ ] **Step 6:** Commit: `feat(project): curves as kinds in one table, with springs, steps, free curves and exact cuts`

---

### Task 4: Kinds of value and loops, and the export

**Files:** Create `project/logic/blend.ts`, `project/logic/loops.ts`. Modify `project.types.ts`, `logic/animate.ts` (+ test), `index.ts`, `README.md`, `export/logic/mixdown.ts` (+ test), `export/README.md`.

**Interfaces — Consumes:** `easeValue`, `easeProgress`, `EASE_KINDS`.

**Interfaces — Produces:**

```ts
// project.types.ts: KeyValue, KeyLoop and KeyTrack exactly as in the spec ("mix", bounded, wrap, before, "offset").

export interface BlendKind {
  /** The value `u` of the way from key `a` to key `b`. */
  between(track: KeyTrack, a: Keyframe, b: Keyframe, u: number): KeyValue;
}
export const BLENDS: { [K in KeyTrack["blend"]]: BlendKind };

export interface LoopKind {
  /** Where `into` (time since the first key, outside 0..span) falls, and how many laps away. */
  fold(into: Micros, span: Micros): { into: Micros; laps: number };
  /** When it repeats, and the times of keys (`offsets` from the first) within one repeat. */
  repeat(offsets: readonly Micros[], span: Micros): { period: Micros; offsets: readonly Micros[] };
}
export const LOOPS: Record<KeyLoop, LoopKind>;

/** Whether the value stays the same from key `i` to the next, whatever the curve. */
export function isStill(track: KeyTrack, i: number): boolean;
```

`BlendKind` and `LoopKind` go in `project.types.ts`. `trackValue` and `keyMoments` keep their signatures.

**Rules the signatures don't show**

- `offset` adds `laps * (last - first)` on number tracks and plays as `loop` on others. The sum happens before the range.
- The range of a number: with `wrap`, a result past `max` (or `min`) comes back by the fewest whole turns of `wrap`; a result inside the range is never touched. Without it, it stops at the range.
- `mix`: numbers, `#rrggbb`, lists of one length and objects with the same keys go member by member. Anything else is `a`. `bounded` keeps progress in 0..1.
- The reader never returns a value it changed in place: `mix` builds new objects.
- `keyMoments` repeats keys before the first when `before` is set and after the last when `after` is. It adds, inside each segment, `a.t + Math.ceil(jump * (b.t - a.t))` for the kind's `jumps`, and repeats those too.
- `isStill`: the ease is `hold`, or both values are equal and the kind has no `movesBetweenEqualKeys`.

- [ ] **Step 1: Write the failing tests** in `animate.test.ts`, with its `track()` helper:

```ts
it("mixes plain values by their shape, and holds when the shapes differ", …)
  // { a: 0, c: "#000000", list: [0, 10] } → { a: 10, c: "#ffffff", list: [10, 20] } at half: { a: 5, c: "#808080", list: [5, 15] }
  // lists of 2 and 3, and objects with different keys: the left value
it("keeps a bounded mix between its keys", …)       // overshoot bezier, y 3: value at half is the right key's
it("adds up on both sides with offset", …)          // keys 0→0, 1s→100: at 2.5 s 250, at -0.5 s -50, at exactly 1 s 100
it("plays loop and ping-pong before the first key", …) // same keys: loop at -0.25 s 75; pingpong at -0.25 s 25
it("wraps past its range instead of stopping", …)   // min -3600 max 3600 wrap 360, offset: 3700 → 3340; 3600 → 3600; without wrap 3600
it("lists the repeats on both sides and the jumps of steps", …)
  // steps 4 over 0..1 s: moments 0, 250_000, 500_000, 750_000, 1 s, and trackValue at each is after the jump
it("is still on a hold or equal values, unless the curve moves between them", …)
```

And in `export/logic/mixdown.test.ts`: `it("steps the tempo where a value curve moves between equal speed keys", …)`: keys at 0 and 4 s, both 1, ease `{ kind: "value", x1: 0.3, v1: 1, x2: 0.7, v2: 1 }` → more than one tempo step, covering the clip; the same with linear → one.

- [ ] **Step 2:** Run both files. Expected: the new tests fail.
- [ ] **Step 3:** Implement. `steady()` in `mixdown.ts` goes; its caller uses `isStill`.
- [ ] **Step 4:** Run both files, then typecheck, lint and test. Expected: pass. Where `KeyValue` now allows objects, narrow with `typeof`; don't cast.
- [ ] **Step 5:** Commit: `feat(project): mixed values, loops on both sides and offsets`

---

### Task 5: Editing tracks without changing the motion

**Files:** Create `project/logic/handles.ts`. Modify `project/logic/keys.ts` (+ test), `logic/mask.ts`, `index.ts`, `README.md`, `transform/transform.commands.ts`, `composition/logic/resize.ts`.

**Interfaces — Consumes:** `splitEase`, `trackValue`, `EASE_KINDS[kind].scale`.

**Interfaces — Produces:** `writeKey` and `writeSpan` keep their signatures.

```ts
/** A segment's two handles: `x` in time (0 to 1), `v` in the value's own units from its key. */
export interface SegmentHandles {
  out: { x: number; v: number };
  in: { x: number; v: number };
}
/** Undefined for a curve without handles. Only `bezier` and `value` have them. */
export function segmentHandles(
  ease: KeyEase | undefined,
  change: number,
): SegmentHandles | undefined;
/** The number track with every value, and what its curves hold in the value's units, times `k`, within `range`. */
export function scaleTrack(
  track: KeyTrack,
  k: number,
  range?: { min: number; max: number },
): KeyTrack;
```

- [ ] **Step 1: Write the failing tests** in `keys.test.ts`:

```ts
it("adding a key in the middle keeps the motion", …)
  // for bezier 0.42,0,0.58,1; overshoot; value; curve: writeKey(track, t, trackValue(track, t), 0),
  // then trackValue of both tracks is within 0.0001 of the change at 100 times
it("marks a key added on a curve smooth, and not one added on a line or with another value", …)
it("gives the first half to the key on the left even when the new key brings its own curve", …)
it("takes the first key's curve before it and the last key's after it", …)
it("a stroke next to an eased stretch leaves it as it was", …)
  // keys 0 and 4 s, bezier; writeSpan 1 s..2 s with one point: outside, same as before at 100 times
it("a cleared span runs straight between its edges", …)
it("scales value curves with the values", …) // scaleTrack(value track, -1): trackValue is the negative at 50 times
```

- [ ] **Step 2:** Run the file. Expected: the new tests fail.
- [ ] **Step 3:** Implement `writeKey`. An existing key within `tolerance` is updated as now. Between two keys, `splitEase(left.ease, u, change)`, with `change` only on a `number` track; the left key takes the first half, the new key the second or the `ease` given. `smooth` when the value equals `trackValue(track, t)`, no `ease` was given and both halves have `segmentHandles`.
- [ ] **Step 4:** Implement `writeSpan` in the spec's order: add both edge keys to the old track (or with `fallback` when it has none), make the one before the span `linear` (also when that key was already there), remove what lies from `from` to `to`, write the points `linear`. No edge key before time 0.
- [ ] **Step 5:** Use `scaleTrack` in `scaleMasks` (its length fields, with their `MASK_RANGES`), in `transform.flip` (`k = -1`) and in `composition/logic/resize.ts`, where `k` for a field is `scaleTransform` of 1 on that field.
- [ ] **Step 6:** Run the file, then typecheck, lint and test. The test "inserts in order with the previous key's ease" stays true: a hold cut in two is two holds. In `keyframe` and `sound` tests, change only expectations that pinned the old bend, and name each in the commit body.
- [ ] **Step 7:** Commit: `fix(project): adding a key in the middle of a curve keeps the motion`

---

### Task 6: The fast reader

**Files:** Create `project/logic/plan.ts`. Modify `logic/animate.ts` (+ test), `README.md`.

**Interfaces — Produces:** nothing new outside the file; `animatedClip(clip, time)` keeps its signature. `plan.ts` exports `planOf(animation)` and `applyPlan(clip, plan, t)`.

**Rules the signatures don't show**

- The plan is a tree by path segment, one root for shared tracks (on the clip) and one for the rest (on `props`), kept in a `WeakMap` by the `animation` object. Tracks without keys are left out.
- A node may have a value **and** children: the value goes first, then the children on a **copy** of it. The value read can be the frozen object stored in the project.
- Every container is copied before it is written, also for odd segments like `__proto__`, so reading can't change anything shared.
- The segment is found by binary search in `trackValue`; with several keys on one time, the last of them counts.

- [ ] **Step 1: Write the failing tests** in `animate.test.ts`:

```ts
it("a value's own track wins over the whole it sits in, and the stored key is untouched", …)
  // "masks.m.shape.points" mix with one key (deep-frozen) { p1: {x: 0, y: 0}, p2: {x: 5, y: 5} },
  // "masks.m.shape.points.p1.x" number 9 → p1.x 9, p1.y 0, p2 as stored
it("reads two keys on one time", …)  // keys 0→0, 1 s→10, 1 s→50, 2 s→100: 1 s is 50, just before 1 s ≈ 10, 1.5 s is 75
```

- [ ] **Step 2:** Run them. Expected: at least the first fails.
- [ ] **Step 3:** Implement. Run the file: all pass, the older `animatedClip` tests unchanged.
- [ ] **Step 4: Measure.** Write `logic/plan.speed.test.ts`, which times 200 reads (after 50 to warm up) and prints ms per read for: 6 tracks of 20 keys; per-point masks of 100 and 300 points, 6 tracks each, 20 keys; one shape track of 300 points, 20 keys. Run it on the old `animate.ts` (from `git show HEAD:…` into the scratch folder) and the new one. Expected: no slower; under 1, 3 and 0.5 ms. **Delete the file**; put the numbers in the commit body.
- [ ] **Step 5:** Run typecheck, lint and test. Commit: `perf(project): read animated clips from a cached tree of tracks`

---

### Task 7: Project file version 8

**Files:** Modify `project/logic/keys.schema.ts`, `project/index.ts`, `workspace/logic/format.ts` (+ test), `workspace/README.md`.

**Interfaces — Produces:** `keyTrackSchema: z.ZodType<KeyTrack>` from `project`.

**Rules the signatures don't show**

- The check refuses only what can't play: no finite `t`, times out of order (equal times are fine), a value that isn't plain data or doesn't fit the `blend`, a bad `ease`, a `value` curve off a number track. It ignores ranges and extra fields. A track with no keys is dropped silently, as now.
- One generator in `format.ts`, `keyTracks(document)`, walks every place a track is stored: clips, stored grade versions, tracks' volume lines, and the masters' in **every mix** of a composition (A and B). Both the check and the version read it.
- The chain of `uses…` conditions becomes a list, newest first: `{ version, uses(document) }[]`. The first match is the version; else 2.
- Version 8 is for: a `mix` track, `before`, `after: "offset"`, `wrap`, `bounded`, a `value`, `spring`, `steps` or `curve` ease, or a handle with `x1 > 1` or `x2 < 0`.

- [ ] **Step 1: Write the failing tests** in `format.test.ts`:

```ts
it("saves version 8 only when keys use something new, and reads it back unchanged", …) // each trigger alone → 8; plain keys → 3
it("keeps every track after keys are added all along strong curves", …)
  // the CURVES of Task 3 on a number track; writeKey at 30 times between two keys; encode, decode: deep equal
it("keeps keys that share a time", …)
it("drops a broken track, on a clip, a grade version and a volume line, and opens the rest", …)
it("existing versions stay as they were", …) // subtitles 7, masks 6, paths 5, grades 4, keys 3, none 2
```

- [ ] **Step 2:** Run the file. Expected: the new ones fail.
- [ ] **Step 3:** Implement; warnings through the module's `log`, as broken grades do.
- [ ] **Step 4:** Run the file, then typecheck, lint and test. Commit: `feat(workspace): project file version 8 for the new keys`

---

### Task 8: The `animation` module

**Files:** Create `src/modules/animation/` as in the tree. Modify `src/app/bootstrap.ts`.

**Interfaces — Consumes:** `writeKey`, `setAnimation`, `keyTolerance`, `clipShownAt`, `contentTime`, `timeOfContent` from `project`.

**Interfaces — Produces:** the types of the spec (`KeyOwnerKind`, `KeyOwner`, `KeyField`, `KeyTarget`, `KeyEdit`, `AnimationApi`), without `firstEase`, `quiet` and `conform`, and with:

```ts
export interface KeyRef {
  ownerId: string;
  path: string;
  keyId: string;
}
export interface KeyOwner {
  /* … as in the spec, and: */
  /** Runs in the same command after tracks at `paths` changed. */
  afterWrite?(ctx: CommandContext, paths: readonly string[]): Promise<void>;
}

export const animationRef: ModuleRef<AnimationApi>;
export const keyTargets, keyOwners; // points "animation.targets", "animation.owners"
export function defineKeyTarget(target: KeyTarget): KeyTarget;
export function defineKeyOwner(kind: KeyOwnerKind): KeyOwnerKind;
/** Complete fields by kind. `number` takes `range?: { min?, max? }` and `wrap?`; `mix` requires `schema`; `step` takes `values?`, `labels?`. */
export const keyField: {
  number(d): KeyField;
  color(d): KeyField;
  step(d): KeyField;
  mix(d): KeyField;
};

export function requireOwner(api: AnimationApi, state: ProjectState, id: string): KeyOwner;
export function requireField(api: AnimationApi, owner: KeyOwner, path: string): KeyField;
export function requireKey(
  owner: KeyOwner,
  ref: Pick<KeyRef, "path" | "keyId">,
): { track: KeyTrack; key: Keyframe };
/** The value as the field stores it (colors lower case), or `animation.invalid_value`. */
export function checkKeyValue(field: KeyField, value: KeyValue): KeyValue;
export function invalidValue(path: string, why: string): CommandFailure;
/** A timeline time brought to where the owner's keys may be. */
export function clampToOwner(owner: KeyOwner, time: Micros): Micros;
export function emptyTrack(field: KeyField): KeyTrack;
/** The field's track with a key at a timeline time (brought into the owner), and that key. */
export function keyAt(
  owner: KeyOwner,
  field: KeyField,
  time: Micros,
  value: KeyValue,
  ease?: KeyEase,
): { track: KeyTrack; key: Keyframe };
/** As in the spec. A track left without keys keeps its last key's value as the static one. */
export function editKeys(ctx, keys: readonly KeyRef[], change): Promise<void>;
```

**Rules the signatures don't show**

- **Owners** are found once per `ProjectState` (`WeakMap`, made in `setup`, dropped when a point changes). A clip owner's `fields` are built the first time they are read, once, with a map by path for `api.field`.
- **The clip owner:** `sound` is whether its track is audio; `end` is its last microsecond (`start + duration - 1`); `frame` from its composition's format; `read(field, time)` is `field.read(animatedClip(clip, time))`. Its `afterWrite` runs, once each, the targets that own one of the paths, with the clip as it was before.
- **`write` checks everything before it changes anything:** each owner exists; a path that gets a track has a field or already had a track; each key value not already in the owner's track passes `checkKeyValue`, so an old out-of-range key never blocks an edit; a `value` curve only on number tracks. Removing a track needs no field. Then one `ctx.mutate`, then `commitStatic`, then `afterWrite`. Empty tracks count as removed.
- `VALUE_CHECKS` replaces the chain of `if`s in `keyframe.guards.ts`; its messages stay. A `mix` value must also be plain data.
- Duplicate refs in `editKeys` count once.

- [ ] **Step 1: Write the failing tests** in `animation.write.test.ts`: a kernel with `createProjectModule(state)`, `animationModule` and a fixture module that contributes a target with a number `glow.amount` (0..1), a mix `glow.shape` and an `afterWrite` that records its calls, and an owner kind `test.line`.

```ts
it("writes a clip and another owner in one undo step", …)
it("changes nothing when one edit fails", …)          // second edit: unknown path → animation.not_keyable, state is the same object
it("refuses a value the field can't hold, and a value curve on a mix", …) // animation.invalid_value
it("lets an old key past its range be moved", …)
it("runs a target's afterWrite once per clip, with the clip as it was", …)
it("keeps the last key's value when its track goes", …) // editKeys returning undefined → commitStatic got it
it("finds a changed clip's fields, not the old ones", …) // api.owner before and after a mutate
```

- [ ] **Step 2:** Run the file. Expected: fails, the module doesn't exist.
- [ ] **Step 3:** Implement, following [the module checklist](../../modules.md#new-module-checklist): tier `core`, `requires: ["project"]`, no commands, no tools. `animation.module.ts` is wiring only. List it in `bootstrap.ts` after `projectModule`.
- [ ] **Step 4:** Run the file, then typecheck, lint and test. Commit: `feat(animation): a core module for who holds keys and how they are written`

---

### Task 9: Fields declared in `animation`

Every module declares its fields in the new point, and every write goes through `animation.write`. What the user and agents see doesn't change.

**Files:** Create `element/element.keys.ts`. Delete `keyframe.fields.ts`, `keyframe.write.ts`, `keyframe.points.ts`. Modify the files marked 9 above and the test setups below.

**Interfaces — Consumes:** all of Task 8.

**Interfaces — Produces:** `elementKeys(ctx): KeyTarget` (id `"element"`, internal). `KeyframeApi` is only `{ view, clipboard }`. `keyframe` no longer exports `keyTargets`, `KeyField` or `KeyTarget`. `PropUi.wrap?: number`.

- [ ] **Step 1: Write the failing test** in `element.commands.test.ts`: `it("runs a target's afterWrite when setProps keys its field", …)`: a fixture module contributes a `keyTargets` entry on the element's own path with an `afterWrite` that records; `setProps` with `at` calls it once. When two targets declare one path, the first declared wins, so the fixture declares its own path on a second element property.
- [ ] **Step 2:** Move `elementTarget` to `element.keys.ts` on the `keyField` factories (`section` is the shared group's or element's label until Task 11). `element.module.ts` requires `animation` and contributes it.
- [ ] **Step 3:** `setProps` builds its keyed part with `keyAt` and calls `animation.write` first, then writes the static part. `resetProps` removes tracks through `animation.write`. When nothing changes there is still no undo step.
- [ ] **Step 4:** `audio.keys`, `speed.keys`, `tint.keys` and `mask.keys` use `keyField` and `defineKeyTarget`, and their modules contribute to `animation`'s point. Their `commitStatic` and `afterWrite` take `ownerId`. `requires` gains `animation`; `keyframe` leaves only where nothing else uses it.
- [ ] **Step 5:** `keyframe`'s commands, tools and UI ask `useModule(animationRef)` or `ctx.require(animationRef)` instead of `fieldsOf` and `fieldOf`, and call `write` with `KeyEdit`s. `requireField`, `checkKeyValue` and `invalidValue` in `keyframe.guards.ts` go.
- [ ] **Step 6:** `transform.group.ts`: `rotation` gets `wrap: FULL_TURN` (360, a constant in `transform`).
- [ ] **Step 7:** Load `animationModule` next to `elementModule` in the tests of: timeline (3), transform, junction, sticker, composition, sound (2), solid, audio, tint, speed, keyframe, marker, path, mask, subtitle.
- [ ] **Step 8:** Run typecheck, lint and test. Only the error codes of the Global Constraints change in tests.

Run: `grep -rn 'keyframe\.\(not_found\|clip_not_found\|not_keyable\|invalid_value\)' src` → nothing left after Task 10; list what remains here in the commit body.

- [ ] **Step 9:** Commit: `refactor(animation): every module declares its keyable fields in one place`

---

### Task 10: Keys named by owner, and the commands

**Files:** Create `keyframe.scale.command.ts`, `keyframe.constants.ts`. Modify the files marked 10 above.

**Interfaces — Consumes:** `editKeys`, `requireOwner`, `requireField`, `keyAt`, `KeyRef`.

**Interfaces — Produces:** every command and tool that took `clipId` takes `ownerId`; `keyframe` re-exports nothing of `KeyRef` (it is `animation`'s). Changed inputs:

```ts
keyframe.setLoop   { ownerId, path, before?, after? }  // each "hold" | "loop" | "pingpong" | "offset"; at least one
                   // replaces keyframe.setAfter; tool keyframe_set_loop; fails with keyframe.no_loop where `loops: false`
keyframe.writeSpan { ownerId, path, spans: { from, to, points: { at, value }[] }[] }  // one or more
                   // → { keyIds, edgeKeyIds }
keyframe.paste     { ownerIds, … }                      // was clipIds
```

**Rules the signatures don't show**

- `clipId` → `ownerId` is a rename across the whole module, `data-key-ref` and the callers: `speed.edit.hook`, `sound.edit.hook`, `tint.key.patch`, `path.follow.commands`, `sound.tools.commands`, `sound.clipline.commands`, `ClipVolumeLine`, `ClipLineKeys`. Let the compiler find them. Commands of other modules (`sound.writeClipPass`, `mask.setPoints`) keep `clipId`.
- `keyValue` as a command input is `number | string | boolean | array of unknown | record of unknown`, **not** a recursive schema, so tools describe it without references. `checkKeyValue` does the real check.
- `writeSpan` accepts `from` and `to` from `owner.start` to `owner.end + 1`, since a stroke may reach a clip's very end. Spans are applied in order, the later wins. `keyIds` are the keys now inside any span; `edgeKeyIds` the new ones outside all of them.
- `setValues` with `offset` still works only on numbers.
- Remove, move, set values, set curve and scale are built on `editKeys`. `grouped` goes.
- `keyframe_list_fields` adds `section` and `display`; `keyframe_sample` reads through `owner.read`. `MAX_SAMPLES` moves to `keyframe.constants.ts`. Descriptions say "owner: a clip id" for now, and list the new curves with their ranges from `EASE_KINDS[…].params`.

- [ ] **Step 1: Write the failing tests** in `keyframe.commands.test.ts`:

```ts
it("sets what happens before and after, and leaves the side not given", …)  // replaces the setAfter test
it("writes several spans as one step and says which keys it made", …)
it("takes a stroke that ends exactly at the clip's end", …)                  // to === clip.start + clip.duration
it("refuses a value curve on a color", …)                                    // animation.invalid_value
it("keys, moves, copies and pastes a plain object", …)                       // fixture field of blend "mix"
```

- [ ] **Step 2:** Run the file. Expected: the new ones fail.
- [ ] **Step 3:** Do the rename, then rebuild the commands on `editKeys`, then the new inputs, then the tools.
- [ ] **Step 4:** Run typecheck, lint and test, and check:

Run: `grep -rnE 'keyframe[._]set_?[aA]fter|of grouped\(|keyframe\.(not_found|clip_not_found|not_keyable|invalid_value)' src docs/*.md` → nothing.

- [ ] **Step 5:** Commit: `feat(keyframe): keys belong to an owner, loops on both sides, several spans in one step`

---

### Task 11: Clear names and values

**Files:** Create `element/logic/names.ts`, `keyframe/logic/format.ts`. Move `inspector/logic/display.ts` to `element/logic/display.ts`. Modify the files marked 11 above and `audio.keys`, `speed.keys`, `tint.keys`, `mask.keys`.

**Interfaces — Produces:**

```ts
/** element: each field's full name and section, worked out with the element and kept with it. */
export function fieldNames(
  element: LayoutSource,
): ReadonlyMap<string, { label: string; section: string }>;
// ResolvedElement.names: ReadonlyMap<…>; `toDisplay` and `fromDisplay` exported from element's index.
/** keyframe: a value as a row shows it: "240 px", "85 %", "On", "#ff8800", an enum's label; plain objects and lists "Shape". */
export function formatValue(value: KeyValue, field: Pick<KeyField, "display" | "labels">): string;
```

**Rules the signatures don't show**

- `fieldNames` walks `resolveLayout(element, () => "")`, so names follow the panel. In a row with a label: `row label + field label`. In a group (`outline.color`): `group label + field label`. Directly in a section: the field's own label if no other field of the element ends up with it, else `section title + field label`. A field label after another word starts in lower case, unless it is one letter or all capitals: "Position X", "Stretch width", "Outline color", "Scale".
- Sections: the resolved section's title. `audio` fields: section "Sound". `speed.rate`: "Speed". A correction's: its head. A mask's: the mask's name, with labels `<mask> · <field>`.
- `display` comes from the `PropSpec` (`display`, `unit`, `step`). Numbers show at most two decimals.

- [ ] **Step 1:** Implement both. No committed test: names are text a person reads (rule 3).
- [ ] **Step 2:** `PropertyRow` shows `field.label` and `formatValue`; its own `formatValue` goes. The Inspector imports `toDisplay` and `fromDisplay` from `@/modules/element`.
- [ ] **Step 3: Check by hand.** In a throwaway test, print `path → label (section)` for every field of `text`, `media`, `solid` and `sticker`. Expected: no two alike in one element, and Position X, Position Y, Stretch width, Pivot X and Outline color as written here. Delete the test.
- [ ] **Step 4:** Run typecheck, lint and test. Commit: `feat(keyframe): rows say "Position X" and show values as the inspector does`

---

### Task 12: The panel on owners

**Files:** Create `keyframe.graph.types.ts`. Rename `ui/ClipGroup.tsx` to `ui/OwnerGroup.tsx`. Modify the files marked 12 above.

**Interfaces — Produces:** `PanelOwner { owner: KeyOwner; fields: readonly KeyField[] }` replaces `PanelClip`. The functions in `keyframe/logic` take a `KeyOwner` where they took a `Clip` for its times and tracks.

**Rules the signatures don't show**

- "Showing: selected" lists selected clips with keys, as now. "All animated" lists `animation.animated(state, open.id)`. On the Sound page both show only owners with `sound`.
- A clip's name still comes from its element's `display`; any other owner shows `label`. The bar behind a summary row shows only for clips.
- `MotionPath` stays about clips; it reads `KEY_PATHS.x` and `KEY_PATHS.y`.
- `pruneSelection` runs when `clips`, `tracks` or `compositions` change and something is selected, and asks `animation.owner`.
- Snap targets of an owner that isn't a clip are only its keys and the playhead.
- The row's loop icon and menu read `before` and `after`. The menu keeps its three entries for "after"; "before" and "Loop and add up" come in stage 3.
- `keyframe.types.ts` ends under 200 lines, the graph's types in the new file.

- [ ] **Step 1:** Change `logic/`, then `panel.rows.hook.ts`, then the components. `Clip` stays imported only in `MotionPath`, `logic/motion.ts`, `ClipBadge` and `KeyAction`.
- [ ] **Step 2:** Run typecheck, lint and test. The test "forgets selected keys that are gone" still passes.
- [ ] **Step 3:** Open the app (or ask the user to) with a project with keys: select, drag, box-select, stretch, copy, paste, curves and handles work as before.
- [ ] **Step 4:** Commit: `refactor(keyframe): the panel shows owners of keys, not only clips`

---

### Task 13: Volume lines as owners

**Files:** Create `sound/sound.lines.ts`. Delete `sound.line.commands.ts`, `sound.clipline.commands.ts`. Rename `sound.line.commands.test.ts` to `sound.lines.test.ts`. Modify the files marked 13 above.

**Interfaces — Consumes:** `defineKeyOwner`, `keyField`, `keyOwners`; the commands of Task 10.

**Interfaces — Produces:** `trackLines` and `masterLines: KeyOwnerKind`, made by one internal factory `lineOwner({ kind, path, find, line, store })`, contributed in `sound.module.ts`. `LINE_PATHS = { track: "mix.volumeDb", master: "master.volumeDb" }` in `sound`. The six commands and their six tools are gone.

**Rules the signatures don't show**

- `sound.track`: `ownerId` is an audio track's id, label the track's name. `sound.master`: a composition's id, label "Master". `start` 0, `end` `Number.MAX_SAFE_INTEGER`, times are timeline times, `sound: true`, field range `VOLUME_DB_MIN..MAX`, `loops: false`, `read` is `trackValue` or 0, `commitStatic` does nothing. A line with no keys is never stored; storing goes through `writeTrack` and `writeComposition` as now.
- `"master"` stays the name in the mixer's own code (`LineTarget`). One helper in `sound` turns a `LineTarget` and the open composition into `{ ownerId, path }`.
- The fader's pass sends one `keyframe.writeSpan` with its spans. A master's pass writes the composition that was open when it began.
- A point of a track's or the master's line is selected in `keyframe`'s selection, as a clip's is. `linePoint` leaves the store, and `ClipLineKeys` has one path for Delete.
- Dragging a point sends `keyframe.move` with the new `value` when time changed, else `keyframe.setValues`, as `ClipVolumeLine` does; the `1e-9` loop goes, since the level is clamped and sent whole. Double-click sends `keyframe.set` without a value.
- Drawing on a clip sends `keyframe.writeSpan` with `KEY_PATHS.volume`.
- `keyframe`'s descriptions now say an owner is "a clip id, an audio track id (mix.volumeDb) or a composition id (master.volumeDb)".

- [ ] **Step 1: Rewrite the test file first**, on the `keyframe` commands with those ids and paths; load `keyframeModule` and what it requires. Keep each case: sets and reads points; refuses 13 dB, a video track and a missing one (`animation.invalid_value`, `animation.owner_not_found`); moves and drops the line with its last key; stays put when a clip moves; master and mix A and B; a stroke keeps the line outside it; a looped Latch pass; skipped stretches; two Touch holds as one step; a Touch release; points outside the span. Add:

```ts
it("lists volume lines among a composition's animated owners", …)
it("forgets a selected point when its creation is undone or its track deleted", …)
```

- [ ] **Step 2:** Run the file. Expected: fails, no such owner.
- [ ] **Step 3:** Implement `sound.lines.ts`, then `sound.automation.ts`, then the lanes, then delete the old commands and tools.
- [ ] **Step 4:** Run typecheck, lint and test, and check:

Run: `grep -rnE 'LineKey\b|LineKeys\b|writePass|writePasses|writeClipPass|linePoint\b|sound_(set|move|remove)_line|sound_write' src docs/*.md | grep -v 'ClipLineKeys'` → only drawing types that hold a point on screen.

- [ ] **Step 5:** Commit: `feat(sound): track and master volume lines are edited with the keyframe tools`. The body lists the six removed tools and what replaces each.

---

### Task 14: One track for a mask's shape

**Files:** Modify `project/logic/mask.ts` (+ test), `project/index.ts`, `mask/logic/keys.ts`, `mask.keys.ts`, `mask.commands.ts`, `mask.points.commands.ts`, `mask.commands.test.ts`, `mask/README.md`.

**Interfaces — Produces:**

```ts
/** project: whether a track keys a path mask's whole shape (a star's number of points shares its path). */
export function isShapeTrack(path: string, track: Pick<KeyTrack, "blend">): boolean;
// mask/logic/keys.ts
export const shapePath = (maskId: MaskId) => `masks.${maskId}.shape.points`;
/** A track of whole shapes, one key per frame, linear between them. */
export function shapeTrack(
  frames: readonly { t: Micros; points: Record<PointId, PathPoint> }[],
): KeyTrack;
```

**Rules the signatures don't show**

- `mask.keys.ts` gives a path mask one `mix` field "Shape" at `shapePath`, before the six fields per point. Its `schema` accepts a record with exactly the mask's points, six finite numbers each. Check keys against `pointOrder`; don't build a schema per point, since a mask can have hundreds. Its static value goes through `mask.setPoints`.
- `setPoints` with `at`: each changed coordinate that has its own track gets a key there. If any other coordinate changed, one key goes on the shape track (made if missing) with the whole shape as given. Without `at`, a changed coordinate that is keyed either way fails with `mask.animated`.
- Inserting a point: with only a shape track, every key's value becomes `insertPoint` on that key's own shape; ids, times and curves stay. With any per-point track on the mask, do it at every time of `pathKeyTimes`: the full shape there, split, goes on the shape track, and the neighbors' own `out` and `in` handle tracks get their new values at those times. The new point has no tracks of its own.
- Removing a point removes it from every key of the shape track, and its own tracks.
- `pointsAt`, `pathKeyTimes` and `shapeKeyTimes` read both forms.
- `scaleMasks` scales the point coordinates in every key of a shape track, with the function it already uses for the stored points.
- `convertMask` writes one shape track.
- Deleting a mask drops its tracks with `setAnimation`, in its own `mutate`.

- [ ] **Step 1: Write the failing tests.** In `mask.commands.test.ts`, run the two existing cases ("inserting a point on an animated path keeps every keyed shape", "removing a point drops its keys") for three clips: per-point tracks (`keyedPathClip`, an old project), one shape track, and a shape track with point `p2` on its own. Compare shapes at every key time; for the shape-only clip also at five times between keys. Add:

```ts
it("keying a changed point writes one key on one track", …)       // 1 track, 1 new key, undone in one step
it("a point on its own keeps its keys and wins over the shape", …)
it("refuses a shape with a point missing or added", …)            // keyframe.set → animation.invalid_value
it("converting an animated ellipse gives one track", …)           // extends the existing case
```

In `project/logic/mask.test.ts`: `it("scales every key of a shape, and leaves a star's points alone", …)`.

- [ ] **Step 2:** Run both files. Expected: the new ones fail.
- [ ] **Step 3:** Implement. Move the insert and remove work to `mask/logic/keys.ts` so that `mask.points.commands.ts` stays under 200 lines.
- [ ] **Step 4:** Run typecheck, lint and test. Commit: `feat(mask): an animated path is one track of shapes`

---

### Task 15: Auto mask to one track, and the mask's UI

**Files:** Modify `automask.path.commands.ts`, `automask.commands.test.ts`, `automask/README.md`, `mask/ui/MaskFields.tsx`, `mask/ui/MaskPathPoints.tsx`, `mask/index.ts` (exports `shapePath`, `shapeTrack`; `keyInto` and `pointPath` leave it if nothing else uses them), `mask/README.md`.

- [ ] **Step 1:** Change the test "replaces the auto mask with a keyed path in one undo step" to expect one track at `shapePath(maskId)` with one key per kept frame. Run it. Expected: fails.
- [ ] **Step 2:** `toPath` writes `shapeTrack(frames)`. A still gets no keys, as now. Run it: pass.
- [ ] **Step 3:** `MaskFields`: the Path row's diamond keys `[shapePath(mask.id)]`. On a mask that has only per-point tracks (an old project), it keys those paths, so its state still shows.
- [ ] **Step 4:** `MaskPathPoints`: right-click a point for a menu (`ContextMenu` of `@/ui`) with **Animate this point on its own**, which runs `keyframe.setMany` with its six paths at the playhead. Disabled, with the reason, when the point already has its own keys.
- [ ] **Step 5:** Run typecheck, lint and test. Commit: `feat(mask): the Path diamond keys the whole shape, and a point can go on its own`

---

### Task 16: Docs, pruning tests and the check in the app

- [ ] **Step 1: Docs.** `CLAUDE.md`: rule 13 (`animation` reads `keyTargets` and `keyOwners`; `keyframe` reads none for now) and the module tree. `docs/modules.md`: tier and points tables. `docs/architecture.md`: how a key is written. `docs/motion-graphics.md`: the Keyframes, Easing and Masks rows. Both changelogs, under Unreleased, in plain words: adding a key keeps the motion, clear names, faster masks, loops before the first key, and for agents the renamed and removed tools.
- [ ] **Step 2: Prune.** Reread every test this plan added against rule 3 and delete those that only prove a mapping or what the compiler checks. Name the deleted ones in the commit body.
- [ ] **Step 3: Search for loose ends.**

Run: `grep -rnE '\.kind === "(bezier|named|hold|linear|value|spring|steps|curve)"' src/modules --include='*.ts*' | grep -v test` → only `project/logic`, and the graph and handles left for stage 4.
Run: `wc -l src/modules/{animation,keyframe}/*.ts src/modules/project/logic/ease/*.ts` → each near 200 or fewer.

- [ ] **Step 4:** Run typecheck, lint, test and `pnpm build`. Expected: all pass. Commit: `docs: keyframes on the new animation core`
- [ ] **Step 5: One fresh agent**, told only the goal and how to start the app, on a **copy** of a project, never the user's own file. It plays a project made before this change next to the same project in v0.2.0 and compares frames and sound, then the same on two exports; adds keys in the middle of eased moves; draws volume on a clip and a track; records a Touch and a Latch pass; drags keys on a ramped clip; animates, edits and converts a pen mask; saves, reopens; undoes each step once; does the same through the MCP tools. Then it reviews the structure for repeated code and loose constants. It reports file and line, and fixes nothing.
- [ ] **Step 6:** Fix what it finds, run the checks again, and tell the user what was verified and what wasn't.
