# Path Interface Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything about a path is where its clip is: a bar under the clip, a box on the picture and one section in the inspector.

**Architecture:** The trip stays an ordinary key track (`follow.progress`). `project` turns that track into a place on the path, laps included. `path` owns the choices (a table of ways to leave and arrive, written as ordinary curves), the commands and the whole interface. `timeline` and `transform` each get one new point, so neither knows about paths.

**Tech Stack:** TypeScript strict, React 19, Zustand, Zod, Vitest. No native changes, no new dependency.

**Spec:** `docs/superpowers/specs/2026-12-28-path-interface-design.md`. The approved prototype is its picture.

## Global Constraints

- `CLAUDE.md` binds. Most relevant: 4 (public entry points), 14 and 15 (commands; a gesture is one command on release), 18 (tools are thin), 24 (no React state per frame), 26 (the timeline stays virtualized), 27 to 31 (small files, types in `.types.ts`, pure logic in `logic/`, TSDoc), 33 to 35 (kit, tokens, sharp shapes).
- **No loose constants.** Every number, size, limit, time and default lives in its module's `<name>.config.ts`, in one exported object, and nowhere else. Code and tests read it from there. A reviewer refuses a new `const NAME = 3` in any other file. The only things exported as a `const` elsewhere are what the app's patterns declare (commands, modules, points) and tables of behavior (`LAPS`, `LEAVES`, `ARRIVES`), which read their numbers from the config. See **Every number**.
- Tests only where rule 3 allows: the document's integrity. The ones below are all of them. Anything else is tried in the app in Task 9.
- A trip always ends exactly at its last key, whatever its speed and laps.
- **No legacy support.** Nobody uses the app yet. No migration, no fallback for a missing field, no file version for the new fields. They are required in the types; the file's schema gives a missing one its default, and that is the only place that knows it can be missing.
- Each task updates the READMEs of what it changes, runs `pnpm docs:tree`, and ends with `pnpm typecheck`, `pnpm lint` and `pnpm test` passing. The app works after every task. One commit per task on `master`, by path, never pushed, with no co-author or AI line.
- Running the app: one copy at a time, on a hidden screen, with copies of projects, only in Task 9.

## Review Focus

1. **Delete with a bar selected.** The clip is selected too, so the timeline's own Delete would remove it. It must only stop following (Task 5, checked in Task 9).
2. **A clip too short for the delay.** Its bar stays inside the clip with its keys apart, never two keys on one time, and the section names it (Task 3, test).
3. **A split or trimmed follower.** Its trip starts or ends outside the clip: the bar shows the part inside, and only an end that is inside can be dragged. The parts of a split clip are still one trip, so nothing may pull them apart, or the picture jumps at the cut (Tasks 3 and 5, test).
4. **Laps or a choice changed on a trip with marks or a curve made by hand.** The marks stay, and a curve the app doesn't recognize is left alone until its own side is chosen (Task 3, test).
5. **A path that crosses itself.** Dragging a clip over the crossing must not jump to the other branch (Task 6, checked in Task 9).

## Reuse (before anything new)

| Exists                                                                                 | Becomes                                                                          |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `seat` and `fitTrip` (Task 3)                                                          | `path.retime`, what dragging or stretching a bar sends                           |
| The `curve` kind of ease, `deepEqual`                                                  | how Leaves and Arrives are stored and read back. No new kind                     |
| `followShift`, the one place a follower is moved                                       | reads laps too, so preview, export, masks and canvas tools follow at once        |
| `scalePath` (`project`)                                                                | its math moves to `warpPoints` (scale, turn, move), which the box uses too       |
| `SelectionBox` and the scale, stretch and turn math of `transform`                     | exported; the path's box is the clip's box                                       |
| The movement line of `keyframe` (`MotionPath.tsx`)                                     | `MovementLine`, drawn by both, so both lines look alike                          |
| `useSnapCandidates`, `snapSpan`, `snapTime`, `timelineSnapTargets`                     | snapping of bars; `path` adds its bars as a target                               |
| `startDrag` (`@/ui`)                                                                   | replaces the hand-made listeners in `path.edit.gesture.ts` and `draw.gesture.ts` |
| `PathDrawing`, `path.create`, `path.attach`, `path.detach`                             | kept; the menu and Add clips use them                                            |
| `FieldRow`, `SliderField`, `NumberField`, `SegmentedControl`, `Popover`, `ContextMenu` | every control of the Path section and the menu                                   |
| Loose numbers in `path`, `timeline`, `transform`, `workspace`                          | each module's config file                                                        |

## Every number

**`project.config.ts`** (added to `path`)

| Name        | Value | What                                                                                                         |
| ----------- | ----- | ------------------------------------------------------------------------------------------------------------ |
| `softShare` | 0.22  | share of a stretch spent speeding up or slowing down, for Soft and for turning back                          |
| `maxLaps`   | 9     | the most laps in one trip                                                                                    |
| `stay`      | 0.25  | how strongly a dragged clip keeps to its branch: extra distance per share of the path moved, in path lengths |

**`path.config.ts`** (new)

| Name                          | Value                                                                                   | What                                                                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `trip.first`                  | `{ leave: "soft", arrive: "soft" }`                                                     | what a new trip is                                                                                                                      |
| `trip.overshoot`              | `{ lands: 0.86, reach: 0.034, peak: 0.35 }`                                             | when it passes the end, how far past it goes, and when it turns back, as a share of what is left                                        |
| `trip.bounce`                 | `{ lands: 0.76, hops: [{ width: 0.6, height: 0.053 }, { width: 0.4, height: 0.019 }] }` | when it lands, and each hop: its share of what is left and its height                                                                   |
| `laps`                        | `{ least: 2, first: 3 }`                                                                | the fewest laps, and what choosing a repeat starts with                                                                                 |
| `delay`                       | `{ first: 300_000, slider: 2_000_000, most: 10_000_000, step: 50_000 }`                 | a project's first delay, the slider's end, the most that can be typed, a step (µs)                                                      |
| `bar`                         | `{ height: 20, least: 300_000, samples: 100, endWidth: 14, order: 0 }`                  | the row (px), the shortest trip a drag leaves (µs), points of its drawing, how wide an end is to press (px), its place among strips     |
| `line`                        | `{ hitWidth: 14, addReach: 24, dotEvery: 200_000, dotSize: 4, labelGap: 14 }`           | the press area (px), how near a double click adds a point (output px), time between dots (µs), a dot (px), a label under its point (px) |
| `box`                         | `{ padding: 50, leastScale: 0.08 }`                                                     | room around the path (output px), the least a drag shrinks it                                                                           |
| `draw`                        | `{ fit: 4, close: 8, apart: 1 }`                                                        | today's `FIT_SCREEN_PX`, `CLOSE_SCREEN_PX` and the spacing in `distinct`                                                                |
| `shapes`                      | `{ width: 1080, … }`                                                                    | the five shapes' points, for a frame whose short side is `width`                                                                        |
| `thumb`                       | `{ width: 36, height: 30, lineWidth: 2 }`                                               | a small drawing in the menu (px)                                                                                                        |
| `section.order`, `tool.order` | 910, 10                                                                                 | places in the inspector and the toolbar                                                                                                 |

**`timeline.config.ts`**, **`transform.config.ts`**, **`workspace.config.ts`** (new): the numbers and names those modules hold now, with the same values. No value changes in Task 1.

## File tree

`+` new, `~` changed, `−` removed. The number is the task.

```
CHANGELOG.md, CHANGELOG.es.md               ~ 9
CLAUDE.md, docs/modules.md                  ~ 4 6  the two new points
docs/motion-graphics.md                     ~ 9    the Motion paths row
src/modules/project/
  index.ts, README.md, project.config.ts    ~ 2
  project.types.ts                          ~ 2    PathRepeat, ClipFollow, MotionPath.delay, pathDelay
  logic/glide.ts                            + 2    speeding up and slowing down as curve parts
  logic/laps.ts                             + 2    LAPS: whole trip ↔ place on the path
  logic/laps.test.ts                        + 2
  logic/path.ts                             ~ 2    past the end; the nearest place on a path
  logic/path.test.ts                        ~ 2
  logic/bezier.ts                           ~ 2    warpPoints
  logic/follow.ts                           ~ 2    NO_FOLLOW, followShift, scalePath
src/modules/workspace/
  workspace.config.ts                       + 1
  the files that hold its numbers           ~ 1
  logic/format.ts                           ~ 1 2  the new fields
  logic/format.test.ts                      ~ 2
src/modules/timeline/
  timeline.config.ts                        + 1
  timeline.layout.ts, timeline.store.ts, timeline.element.command.ts,
    and the ui files that hold numbers      ~ 1
  index.ts, README.md                       ~ 1 4
  timeline.points.ts, timeline.types.ts     ~ 4    clipStrips; a snap target is told whom to ignore
  logic/strips.ts                           + 4    which strips a track shows, and their height
  ui/StripRow.tsx                           + 4    the row under a lane
  ui/SnapLine.tsx                           + 4    the yellow line
  ui/TimelineLanes.tsx, ui/TrackHeader.tsx,
    ui/TimelinePanel.tsx                    ~ 4
  ui/clip.gesture.ts, ui/snap.hook.ts       ~ 4
src/modules/{keyframe,marker,sound}/        ~ 1    read timelineConfig
src/modules/transform/
  transform.config.ts                       + 1
  logic/gestures.ts, ui/transform.gesture.ts, transform.group.ts ~ 1
  transform.points.ts                       + 6    canvasMoves
  transform.types.ts, index.ts, README.md   ~ 6
  ui/SelectionBox.tsx, ui/TransformOverlay.tsx ~ 6
src/modules/keyframe/
  ui/MovementLine.tsx                       + 6    the line both modules draw
  ui/MotionPath.tsx, ui/PanelToolbar.tsx    ~ 6    draws it; "Show movement"
  index.ts, README.md                       ~ 6
src/modules/path/
  path.config.ts                            + 1 3 5 6 7
  path.types.ts, path.store.ts              ~ 3 5 7 8
  path.group.ts                             ~ 3 8  repeat, laps; its own layout
  path.schema.ts                            ~ 3    shape, center
  path.commands.ts                          ~ 3    create from a shape, with a delay
  path.follow.commands.ts                   ~ 3    attach joins the line
  path.trip.commands.ts                     + 3    trip, mark, unmark, space
  path.commands.test.ts                     ~ 3
  path.mcp.ts, index.ts, README.md          ~ 3 to 8
  path.module.ts                            ~ 3 to 8
  logic/trip.ts                             + 3    LEAVES, ARRIVES; writing and reading a trip's curves
  logic/followers.ts                        + 3    who follows, in order; seating a trip; who is out of place
  logic/shapes.ts                           + 3    the five shapes, brought into a frame
  logic/bar.ts                              + 5    a bar's box, its drawing, where laps start
  ui/PathBar.tsx, ui/bar.gesture.ts         + 5
  ui/path.keys.hook.ts                      + 5    Delete on a bar, a mark or a point
  ui/PathOverlay.tsx                        ~ 6    only puts the parts together
  ui/PathPoints.tsx, ui/PathBox.tsx,
    ui/TripDots.tsx                         + 6
  ui/along.gesture.ts, ui/box.gesture.ts    + 6
  ui/path.edit.gesture.ts, ui/draw.gesture.ts ~ 6  startDrag
  ui/PathTool.tsx, ui/PathMenu.tsx, ui/PathThumb.tsx + 7
  ui/PathDrawing.tsx                        ~ 1    reads pathConfig
  ui/PathSection.tsx, ui/WhoFollows.tsx,
    ui/DelayRow.tsx, ui/TripChoices.tsx,
    ui/RepeatRow.tsx                        + 8
  ui/PickBadge.tsx, ui/PickOverlay.tsx,
    ui/picking.hook.ts                      + 8
  ui/PathBadge.tsx                          − 5    the bar says it
  ui/PathsSection.tsx, ui/PathRow.tsx       − 5    paths leave the Library
  ui/PathPicker.tsx                         − 8    the section replaces it
```

---

### Task 1: Config files first

**Files:** `path.config.ts`, `timeline.config.ts`, `transform.config.ts`, `workspace.config.ts` (new); every file in those four modules that holds a loose number, size, name or limit; the callers in `keyframe`, `marker` and `sound`; the READMEs.

**Interfaces — produces:** `pathConfig` (only `line.addReach` and `draw` for now), `timelineConfig` (exported from `timeline`'s index), `transformConfig`, `workspaceConfig`. Each is one object `as const`, grouped by subject, with a one-line reason for each entry. `trackHeight(kind)` and `rowsAbove(scope)` stay functions in `timeline.layout.ts` and read the config.

- [ ] **Step 1:** Create the four files. Move into `timelineConfig`: all of `timeline.layout.ts` (heights by track kind included, and the three selectors), the zoom limits of `timeline.store.ts`, `ELEMENT_DURATION`, `SCROLLBAR_HEIGHT` and `MINOR_PER_STEP`. Into `transformConfig`: the seven numbers of `gestures.ts`, `SNAP_SCREEN_PX` and `FULL_TURN`. Into `workspaceConfig`: the file versions, the format's name, the autosave times, the thumbnail's, `SHAPE_SIZE`, `SHOWN`, the folder, the extension and the default name. A name that isn't a setting stays where it is (tables of labels, CSS class lists, `MINUTE`).
- [ ] **Step 2:** Replace every use, including `SNAP_PX`, `HEADER_WIDTH`, `RULER_HEIGHT`, `CONTEXT_HEIGHT` and the selectors in other modules. The old exports go; nothing is exported twice.
- [ ] **Step 3:** Check that nothing loose is left:

Run: `grep -rnE '^(export )?const [A-Z][A-Z0-9_]+\b.*= *-?[0-9(]' src/modules/{path,timeline,transform,workspace} --include='*.ts*' | grep -v test`
Expected: only `MINUTE`, `HOUR` and `DAY` in `workspace/logic/labels.ts`.

- [ ] **Step 4:** The three checks pass with no test changed. Commit: `refactor: path, timeline, transform and workspace keep their numbers in one config file each`

---

### Task 2: The trip, in the project

**Files:** `project` and `workspace` as marked in the tree.

**Interfaces — produces** (all exported from `@/modules/project`):

```ts
type PathRepeat = "once" | "loop" | "pingpong";
interface ClipFollow { pathId; progress; orient; repeat: PathRepeat; laps: number }
interface MotionPath { /* … */ delay: Micros }
interface ProjectState { /* … */ pathDelay?: Micros } // the last delay used

/** Speeding up over `up`, an even stretch, slowing down over `down` (shares of the way), as curve parts. */
glideParts(up: number, down: number): EasePart[];
/** The ways to repeat. */
LAPS: Record<PathRepeat, LapKind>;
/** Which lap (from 0) a moment of the whole trip is in. */
lapAt(follow: ClipFollow, progress: number): number;
/** Where on the path a moment of the whole trip is: 0 its start, 1 its end; under 0 or over 1 is past them. */
placeOf(follow: ClipFollow, progress: number): number;
/** The inverse: the moment of the whole trip when lap `lap` is at `place`. */
progressAt(follow: ClipFollow, lap: number, place: number): number;
/** The place on a path nearest to a point, keeping to the branch around `from`. */
nearestPlace(path: MotionPath, at: Vec2, from: number): number;
/** Points and handles scaled and turned about `anchor`, then moved. */
warpPoints(points: readonly PathPoint[], warp: PathWarp): PathPoint[];
interface PathWarp { anchor: Vec2; scaleX: number; scaleY: number; rotation: number; dx: number; dy: number }
```

- [ ] **Step 1: Write the failing tests.** `laps.test.ts`:

```ts
const loop = (repeat: PathRepeat, laps: number): ClipFollow => ({ ...NO_FOLLOW, repeat, laps });

it("a loop starts over at each lap and ends at the end", () => {
  const f = loop("loop", 3);
  expect(placeOf(f, 0.5)).toBeCloseTo(0.5); // the middle of lap 2
  expect(placeOf(f, 1 / 3)).toBeCloseTo(0);
  expect(placeOf(f, 1)).toBe(1);
});
it("back and forth ends where its last lap goes", () => {
  expect(placeOf(loop("pingpong", 2), 0.5)).toBeCloseTo(1);
  expect(placeOf(loop("pingpong", 2), 1)).toBe(0);
  expect(placeOf(loop("pingpong", 3), 1)).toBe(1);
});
it("passes the end by the same share, however many laps", () => {
  expect(placeOf(loop("loop", 3), 1.03)).toBeCloseTo(1.03);
  expect(placeOf(loop("pingpong", 2), 1.03)).toBeCloseTo(-0.03);
});
it("a place in a lap reads back", () => {
  for (const repeat of ["loop", "pingpong"] as const) {
    const f = loop(repeat, 3);
    for (const lap of [0, 1, 2]) expect(placeOf(f, progressAt(f, lap, 0.3))).toBeCloseTo(0.3);
  }
});
```

In `path.test.ts`, "an open path holds its ends" becomes "an open path goes straight on past its ends": on the 100 px line of that file, 1.1 is 10 px past the end and −0.1 is 10 px before the start, with the end's angle. In `format.test.ts`: a project whose path has a `delay`, whose clip has `repeat` and `laps`, and which has a `pathDelay` comes back unchanged.

- [ ] **Step 2:** Run `pnpm vitest run src/modules/project src/modules/workspace`. Expected: the new ones fail.
- [ ] **Step 3: `glide.ts` and `laps.ts`.** With `v = 1 / (1 - up / 2 - down / 2)`, `glideParts` gives up to three parts that meet at `(up, v·up/2)` and `(1 − down, 1 − v·down/2)`: the parabola up as an exact cubic (handles at ⅓ and ⅔ of its width, heights 0 and a third of its rise), the straight line, the parabola down. A share of 0 leaves its part out. `LAPS` has one entry per repeat, `{ place(u, lap, laps), solve(place, lap, laps) }`, where `u` is 0 to 1 inside the lap. `loop` is even. `pingpong` runs odd laps backwards and slows by `softShare` at each turn: at a lap's start unless it is the first, at its end unless it is the last. Its curves are `glideParts` read with `easeProgress`, built once for the four cases. `solve` halves the interval `ease.readSteps` times. Outside 0 to 1, `placeOf` adds what is over to the end the last lap reaches, in its direction.
- [ ] **Step 4: `path.ts`.** Past an open end, `pathPointAt` goes on from the end along its direction by the distance over. A closed path still wraps. `nearestPlace` measures to each piece of the length table, adding `|place − from| × stay × length`, and returns the exact place on the best piece.
- [ ] **Step 5: `follow.ts`.** `NO_FOLLOW` gets `repeat: "once", laps: 1`. `followShift` samples the path at `placeOf(follow, progress)`. `scalePath` calls `warpPoints`.
- [ ] **Step 6: `format.ts`.** `delay` and `pathDelay` are whole numbers from 0, `repeat` is one of the three and `laps` is whole from 1 to `maxLaps`. The file versions don't change.
- [ ] **Step 7:** The three checks pass. Commit: `feat(project): a trip along a path has laps and can pass the end`

---

### Task 3: The commands

**Files:** `path` as marked for 3.

**Interfaces — consumes:** Task 2; `animationRef.owner` and `write`; `deepEqual`.
**Produces:**

```ts
type LeaveId = "now" | "soft";
type ArriveId = "stop" | "soft" | "overshoot" | "bounce";
/** The choices read back from a trip; null is a curve made by hand. */
interface Trip { leave: LeaveId | null; arrive: ArriveId | null }

// logic/trip.ts
LEAVES: readonly { id: LeaveId; label: string; up: number }[];              // At once 0, Soft softShare
ARRIVES: readonly { id: ArriveId; label: string; down: number; lands: number;
  after?(slope: number, laps: number): EasePart[] }[];
tripEase(leave: LeaveId, arrive: ArriveId, laps: number): KeyEase;
tripOf(track: KeyTrack, laps: number): Trip;
withTrip(track: KeyTrack, trip: Trip, laps: number): KeyTrack;              // a null side is left as it is

// logic/followers.ts
/** One trip, in timeline times. Clips of one track with the same trip are parts of a split clip: one follower. */
interface Follower { clips: readonly Clip[]; leaves: Micros; arrives: Micros }
followersOf(state: ProjectState, pathId: PathId): Follower[];
delayOf(state: ProjectState, path?: MotionPath): Micros;                    // the path's; without one, pathDelay ?? delay.first
followerOf(state: ProjectState, clipId: ClipId): Follower | undefined;
/** The trip leaving then and lasting that long, shortened and moved to stay inside the follower's clips. */
fitTrip(follower: Follower, leaves: Micros, length: Micros): { leaves: Micros; arrives: Micros };
/** One clip's keys spread over a trip. */
seat(owner: KeyOwner, track: KeyTrack, trip: { leaves: Micros; arrives: Micros }): KeyTrack;
outOfPlace(state: ProjectState, pathId: PathId): { clipId: ClipId; short: boolean }[];

// logic/shapes.ts
PATH_SHAPES: readonly { id: ShapeId; label: string; closed: boolean; points: readonly PathPoint[] }[];
shapeIn(format: ProjectFormat, id: ShapeId, center: Vec2): PathPoint[];
```

| Command                 | Tool          | Input                                                              | Does                                                                                                                                                                                                                                                                                                  |
| ----------------------- | ------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `path.create` (changed) | `path_create` | `points` or `shape` with `center`, exactly one of the two          | a shape is named after itself. The path gets `delay: delayOf(state)`                                                                                                                                                                                                                                  |
| `path.attach` (changed) | `path_attach` | as today                                                           | a clip joining a path that has followers is seated behind the last to leave: the delay after it, for as long, with its choices, laps and Turn with it. On an empty path a clip keeps its Progress keys, or gets a trip over its whole length with `trip.first`. Several clips join in the order given |
| `path.trip`             | `path_trip`   | `clipIds`, and at least one of `leave`, `arrive`, `repeat`, `laps` | sets how clips travel                                                                                                                                                                                                                                                                                 |
| `path.mark`             | `path_mark`   | `clipId`, `at`, `place` (0 to 1)                                   | the clip is at `place` at that time, in the lap playing then                                                                                                                                                                                                                                          |
| `path.unmark`           | `path_unmark` | `clipId`, `keyIds`                                                 | removes marks between the ends                                                                                                                                                                                                                                                                        |
| `path.space`            | `path_space`  | `pathId`, `delay`                                                  | every follower leaves `delay` after the one before; the path and the project remember it. Returns `{ short }`, the clips without room                                                                                                                                                                 |

- [ ] **Step 1: Write the failing tests** in `path.commands.test.ts`. The two tests about attaching change with what they check. New ones, using its fixtures (clips of 2 s at 0) and `pathConfig`:

```ts
it("a new trip fills its clip and reads back as soft");
//   leaves 0, arrives on the last frame; tripOf → { leave: "soft", arrive: "soft" }
it("every choice reads back, and ends at the end of the path");
//   for every leave × arrive × laps 1 and 3: keyEase accepts it, easeProgress(ease, 1) is 1, tripOf gives the pair
it("a clip joining a path leaves a delay after the last, for as long");
//   first follower's trip 0 to 1 s, delay 0.3 s → the second leaves at 0.3 s and arrives at 1.3 s, one undo step
it("a clip without room stays inside itself");
//   space with 5 s between clips of 2 s → the second's trip is inside its clip, two keys apart, and is in `short`
it("the parts of a split clip stay one trip");
//   split the second follower at 1 s, then space, then path.trip on one part →
//   both parts leave and arrive at the same times and read the same choices
it("laps and choices leave marks and hand-made curves alone");
//   a mark at 0.5, arrive "overshoot", then laps 3 → the mark's time and value stay, the last stretch reads overshoot;
//   a last stretch set to a bezier stays that bezier through path.trip { leave: "now" }
it("a mark keeps the trip's choices");
//   soft and bounce; path.mark in the middle → tripOf gives the same; path.unmark → the first track again
```

- [ ] **Step 2:** Run `pnpm vitest run src/modules/path`. Expected: the new ones fail.
- [ ] **Step 3: `logic/trip.ts`.** `tripEase` is `glideParts(up, down)` squeezed into 0 to `lands`, then `after`. At once with Stop is `{ kind: "linear" }`. What comes after landing, with `r = 1 − lands` and `slope` the speed on landing:

```ts
// overshoot: on past the end at the same speed, then back
const p = lands + r * peak;
const top = 1 + reach;
[{ x1: lands + (p - lands) / 3, y1: 1 + Math.min(reach, (slope * (p - lands)) / 3), x2: p - (p - lands) / 3, y2: top, x: p, y: top },
 { x1: p + (1 - p) / 3, y1: top, x2: 1 - (1 - p) / 3, y2: 1, x: 1, y: 1 }]
// bounce: one parabola per hop, `width * r` wide. Its height is divided by `laps`, since only the last lap bounces
{ x1: from + w / 3, y1: 1 - (4 * height) / 3 / laps, x2: to - w / 3, y2: 1 - (4 * height) / 3 / laps, x: to, y: 1 }
```

The last hop ends at exactly 1. With two keys one curve holds both choices: changing one side when the other is null gives the other `trip.first`. With more keys the first stretch takes `tripEase(leave, "stop")` and the last `tripEase("now", arrive)`. `tripOf` compares with `deepEqual`.

- [ ] **Step 4: `logic/followers.ts`.** Followers are sorted by when they leave, then by their track from the top, then by the clip's start, so clips that leave together keep an order. A follower's room is from the first frame of its first part to the last frame of its last. A clip with fewer than two Progress keys counts as leaving at its first frame and arriving at its last. `outOfPlace` compares with where the delay puts each one, within half a frame; `short` is when its room was the reason.
- [ ] **Step 5: `logic/shapes.ts`.** The points in `pathConfig.shapes`, as `x, y, inX, inY, outX, outY` (a point with four numbers has `out` opposite to `in`):

| Shape           | Points                                                                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Line            | (−300, 0, −100, 0) (300, 0, −100, 0)                                                                                                             |
| Arc             | (−320, 150, −60, 150, 60, −190) (320, 150, −60, −190, 60, 150)                                                                                   |
| Circle (closed) | (0, −260, −143.6, 0) (260, 0, 0, −143.6) (0, 260, 143.6, 0) (−260, 0, 0, 143.6)                                                                  |
| Wave            | (−360, 0, −60, 90, 70, −110) (−180, 0, −70, −110, 70, 110) (0, 0, −70, 110, 70, −110) (180, 0, −70, −110, 70, 110) (360, 0, −70, 110, 60, −90)   |
| Loop            | (−380, 210, −120, 30) (60, 150, −190, 50) (230, −70, 0, 140) (30, −250, 130, 0) (−170, −70, 0, −140) (−20, 150, −120, −50) (380, 210, −140, −10) |

`shapeIn` scales `shapes` by the frame's short side over `shapes.width` and moves the shape by the least that keeps it in the frame.

- [ ] **Step 6: The commands.** `path` requires `animation` from here on. `path.trip`, `path.mark`, `path.unmark`, `path.space` and `path.detach` act on every part of a follower (`followerOf`). Tracks are written with `animation.write`, all owners in one call. Choosing a repeat without `laps` keeps the clip's laps when it has two or more, else takes `laps.first`; Once means 1 lap. When laps change, recognized choices are written again. `path.mark` clamps `at` into the trip, reads `tripOf` first, writes the key with `keyAt`, then puts the recognized choices back with the new inner stretch even. Errors: `path.not_following`, `path.nothing`, `path.clip_not_found`, `path.not_found`.
- [ ] **Step 7:** `followGroup` declares `repeat` and `laps` as `hidden` and `readOnly`, as `pathId` is. `path_list` gives each follower as `{ clipId, leaves, arrives, leave, arrive, repeat, laps }`, and the path's `delay`.
- [ ] **Step 8:** The three checks pass. Commit: `feat(path): a trip has a way to leave and arrive, laps, marks and a delay`

---

### Task 4: Room under a clip, and the snap line

**Files:** `timeline` as marked for 4; `CLAUDE.md` (rule 13), `docs/modules.md`.

**Interfaces — produces:**

```ts
/** A row under a clip (when it travels a path). The timeline reads them, by `order`. */
interface ClipStrip extends Scoped {
  id: string;
  order: number;
  /** In px. A track is that much taller while one of its clips has the strip. */
  height: number;
  appliesTo(clip: Clip): boolean;
  /** Drawn in a box as wide as the clip. */
  component: ComponentType<{ clip: Clip; selected: boolean; pxPerSecond: number }>;
}
clipStrips: Point<ClipStrip>;
interface TimelineSnapTarget {
  times(state, compositionId, ignore?: ReadonlySet<ClipId>): readonly Micros[];
}
interface TimelineApi {
  /* … */ snapLine: StoreApi<{ at: Micros | null }>;
}
```

- [ ] **Step 1:** `logic/strips.ts`: `stripsOf(state, track, strips): readonly ClipStrip[]`, those that apply to any clip of the track, also outside the rendered pages, so a lane doesn't change height while scrolling. `TimelineLanes` works it out once per track and gives the height to the header and the row.
- [ ] **Step 2:** `StripRow` sits under `TrackLane` in the same column and draws only the clips it is given (rule 26). Each box is `data-strip-of={clip.id}`, at the clip's left and width. A track without strips renders nothing. The lane keeps `trackHeight(kind)`, so transitions, cut marks, mask problem marks and recordings don't change. `TrackHeader` takes the extra height.
- [ ] **Step 3:** `clip.gesture.ts` moves the strips of the dragged clip and its partners with them, and puts them back on Escape. On a trim they stay until release.
- [ ] **Step 4:** `SnapLine` is one element over the lanes (`bg-warning`), moved by a subscription to `snapLine`, never by React. `clip.gesture.ts` sets it while an edge sits on a candidate and clears it on release and on Escape. `useSnapCandidates` passes `ignore` to every target.
- [ ] **Step 5:** The three checks pass. Commit: `feat(timeline): a row under clips for modules, and a line where a drag snaps`

---

### Task 5: The bar

**Files:** `path` as marked for 5.

**Interfaces — consumes:** `clipStrips`, `snapLine`, `followersOf`, `tripOf`, `seat`.
**Produces:** `PathUiState.selected: { pathId: PathId; clipId: ClipId } | null` (replaces `selectedPathId`) and `selectedMark: string | null` (a key's id).

- [ ] **Step 1:** `logic/bar.ts`: `barOf(clip, owner)` gives the span on the timeline cut to the clip, whether each end is inside it, the marks between, `samples` points of the drawing (height is `placeOf`, room above for Overshoot) and the times at which each lap after the first starts.
- [ ] **Step 2:** `PathBar`: the thin line over the clip's whole width; the bar with the drawing, the path's name and `4.9 s`, or `3 × 1.6 s` with laps; a diamond at each end that is inside and at each mark; a line at each lap. A clip without two Progress keys shows the thin line and the name.
- [ ] **Step 3:** `bar.gesture.ts`, on `startDrag`. An end and the middle send `path.retime` (new here: `clipId`, `leaves`, `arrives`; tool `path_retime`), which seats every part of the follower. A mark sends `path.mark` with its `keyId` (new here: moves that mark, keeping its place unless one is given), kept a frame from its neighbors. All stay inside the clip and no shorter than `bar.least` (or the clip, when that is shorter). Ends snap with `snapTime` and the middle with `snapSpan`; Ctrl turns snapping off, as for keys. While dragging, the bar moves in the DOM and the picture shows where the clip would be at the playhead (`previewProps` with `follow.progress`). Release sends one command, which acts on every part of the follower, so a split clip stays one trip. Escape puts back.
- [ ] **Step 4:** A press on the bar selects the clip and sets `ui.selected`; on a mark it also sets `selectedMark`. The module clears both when the timeline's selection becomes anything else. A right click offers Stop following and Delete path, at the playhead.
- [ ] **Step 5:** `path.keys.hook.ts` takes over the Delete listener of `PathOverlay` (capture phase, `useOwnShortcut`): a selected point goes, else a selected mark (`path.unmark`), else, with a bar selected, the clip stops following (`path.detach`). It always stops the event then, so the timeline never deletes the clip.
- [ ] **Step 6:** Contribute `clipStrips` `path.bar` and `timelineSnapTargets` `path.trips` (both ends of every trip, without ignored clips). Remove `PathBadge.tsx`, `PathsSection.tsx`, `PathRow.tsx`, their contributions and `media` from `requires`: the bar shows and picks a path now, and until Task 7 a new one is drawn from the inspector.
- [ ] **Step 7:** The three checks pass. Commit: `feat(path): a bar under the clip shows when it travels`

---

### Task 6: On the picture

**Files:** `transform`, `keyframe` and `path` as marked for 6; `CLAUDE.md` (rule 13), `docs/modules.md`.

**Interfaces — produces:**

```ts
/** Who takes over a plain drag of a picture on the canvas (a clip on a path). The first that returns true has it. */
interface CanvasMove {
  id: string;
  start(drag: CanvasMoveStart): boolean;
}
interface CanvasMoveStart {
  clipId: ClipId;
  down: PointerEvent;
  frame: HTMLElement;
  format: ProjectFormat;
}
canvasMoves: Point<CanvasMove>; // transform
(SelectionBox, scaleTransform, stretchTransform, rotateTransform, transformConfig); // exported by transform
/** The line of a movement over the frame. */
MovementLine: ComponentType<{ d: string; format: ProjectFormat }>; // keyframe
```

- [ ] **Step 1:** `TransformOverlay` asks `canvasMoves` before it starts a `move`, unless Shift is held. `SelectionBox` puts `data-side` (`l`, `rt`, …) on its handles, and its `transform` is only needed with the pivot.
- [ ] **Step 2:** `along.gesture.ts`, contributed as `path.along` (`path` requires `transform` from here on): takes a clip that follows a path. The pointer becomes a place with `nearestPlace`, from the clip's place now. Each move previews `follow.progress` (`progressAt` in the lap playing). Release sends `path.mark` at the playhead. A press that doesn't move only selects.
- [ ] **Step 3:** `MovementLine` comes out of `MotionPath.tsx`, unchanged in look, and `PathOverlay` draws its line with it. The switch and its tooltip read **Show movement**.
- [ ] **Step 4:** `PathOverlay` keeps what decides which path shows and puts the parts together: `PathPoints` (points, handles and stems, as now), `TripDots` (white dots every `dotEvery` of the selected clip's trip, and the words start and end; a closed path has only start) and `PathBox`.
- [ ] **Step 5:** `PathBox` is `SelectionBox` around the path plus `box.padding`, shown while `ui.selected` is set and no point is. `box.gesture.ts`: the math of `transform` about the opposite corner or side gives a `PathWarp`; corners keep the proportions, Shift turns by the step in `transformConfig`, and nothing gets smaller than `leastScale`. Dragging the line selects the path and moves it. All redraw with `paintPath` and send one `path.update`. The double click still adds a point.
- [ ] **Step 6:** `path.edit.gesture.ts` and `draw.gesture.ts` use `startDrag`. `mask`, which calls them, behaves as before.
- [ ] **Step 7:** The three checks pass. Commit: `feat(path): move, resize and turn a path, and drag its clips along it`

---

### Task 7: The menu

**Files:** `path` as marked for 7.

- [ ] **Step 1:** `PathThumb`: a path's points as a small drawing (`pathData`).
- [ ] **Step 2:** `PathMenu({ clipId, onClose })`: the five shapes; Draw it yourself (`ui.drawing`); the composition's paths with a ✓ on the clip's own and a bin on those nobody follows (`path.remove`); Stop following. A shape sends one `path.create` with `center` at the clip's position at the playhead and `attach`. A path sends `path.attach`. Then the path is selected and the preview plays from where the clip leaves.
- [ ] **Step 3:** `PathTool`: the **Path** button (`ToolbarAction`, `Spline`) in a `Popover`, contributed to `timelineTools`. Disabled without exactly one clip on a video track that can follow, with the reason as its tooltip.
- [ ] **Step 4:** The three checks pass. Commit: `feat(path): a Path button with shapes to start from`

---

### Task 8: The Path section

**Files:** `path` as marked for 8.

**Interfaces — consumes:** `sectionLayouts` (`SectionLayoutProps`), `outOfPlace`, the commands of Task 3, `PathMenu`.
**Produces:** `PathUiState.picking: { pathId: PathId; clipIds: ClipId[] } | null`.

- [ ] **Step 1:** `followGroup.layout` becomes `{ title: "Path", layout: "path", tab: "video", order: section.order, items: ["orient"] }`, with `orient` labeled **Turn with it**. `path` contributes the section layout `path`. Progress leaves the panel and stays keyable.
- [ ] **Step 2:** `PathSection`: without a path, a line that says so and **Move along a path**, which opens `PathMenu`. With one: Name (`path.update`), `WhoFollows`, `DelayRow` (two followers or more), Lasts, `TripChoices` twice, `RepeatRow`, Turn with it (`renderItem`), Stop following. Selecting the bar scrolls the section into view.
- [ ] **Step 3:** `TripChoices` draws each entry of `LEAVES` or `ARRIVES` with its curve, sampled from `tripEase`. The lit one comes from `tripOf`; none is lit for a curve made by hand. A click sends `path.trip` and plays from where the clip leaves.
- [ ] **Step 4:** `RepeatRow`: Once, Loop, Back and forth, and laps from `laps.least` to `maxLaps`.
- [ ] **Step 5:** `DelayRow`: `SliderField` to `delay.slider`; typing goes to `delay.most`. Moving it slides the bars in the DOM, release sends one `path.space`. Under it one line: together, evenly apart, moved by hand, or the names of the clips without room (`outOfPlace`).
- [ ] **Step 6:** `WhoFollows`: a row per follower (a split clip is one) with `first` or `+0.60 s`, a click that selects it and a ✕ (`path.detach` at the playhead); then **Add clips**.
- [ ] **Step 7:** Adding: while `ui.picking` is set, `PickBadge` (a `clipActions` badge covering each clip that can follow) and `PickOverlay` (over the frame, with `useVisibleLayers` and `topmostAt`) add or take back a clip and show a ✓. A clip that already follows shows it and doesn't change. Done sends one `path.attach`. Escape, another page or another composition ends it with nothing changed (`picking.hook.ts`).
- [ ] **Step 8:** Remove `PathPicker.tsx` and its contribution.
- [ ] **Step 9:** The three checks pass. Commit: `feat(path): one section for the whole path`

---

### Task 9: In the app, and the words

- [ ] **Step 1: The app** (one copy, a hidden screen, a copy of the Motion demo project). Try all nine points of the design's "What the person sees", then:
  - Delete with a bar selected: the clip is still there and no longer follows (Review Focus 1).
  - A split follower's two bars; a clip too short for the delay (2, 3).
  - A clip dragged over the crossing of a Loop shape stays on its branch (5).
  - A bar on a clip with a speed ramp and on a reversed one: its ends are where the clip leaves and arrives.
  - A bar next to a transition, with automatic mask marks, and in a second composition.
  - Undo and redo after each kind of gesture: one step each.
  - A short export of Overshoot with three laps: its frames match the preview.
  - A timeline of 200 clips with bars scrolls as it did before Task 4 (measured before and after).
- [ ] **Step 2:** Fix what that finds, each fix in its own commit.
- [ ] **Step 3: Tests.** Read the ones this plan added again. Delete any that only repeat what another one proves.
- [ ] **Step 4: Words.** Both changelogs, under Unreleased: the bar, the menu and shapes, the box, repeat, the delay, Paths no longer in the Library, **Show movement**, going past the end of an open path. The line that says a newly attached path starts even goes. `docs/motion-graphics.md`: the Motion paths row, with what is still missing. The path README says how all of it works, what was left out, and the decisions of the spec.
- [ ] **Step 5:** Delete this plan and its spec, once the README holds what is still true. Commit: `docs: the path interface is done`
