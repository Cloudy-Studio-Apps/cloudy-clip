# Keyframes, on a new core

Keyframes that feel like a professional tool, on a base other modules and addons can build on. This
replaces how keys are declared, read and written; how they are saved mostly grows.

It follows the first keyframes design, which built what exists (removed once built: read `src/modules/keyframe/README.md`, or git history). Where the two disagree, this one
wins. The gaps come from `docs/motion-graphics.md`.

## Why

The owner edits logo animations in After Effects and wants to do that here. The first version plays,
undoes and exports well, but everyday editing feels unfinished, and the code is hard to extend. The
owner asked for a rebuild where it helps: "easy scale code, easy extend, easy other modules gets the
information needs from it, or add some addon".

## What is wrong today

Measured or read in the code on 2026-12-27.

| #   | Problem                                                                                            | Where                                                       |
| --- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 1   | A key added in the middle of an eased move changes it: speed there goes from 86 to 1               | `writeKey` copies the ease to both halves                   |
| 2   | A curve belongs to the key before it, so nothing eases into a key; F9 on the last key does nothing | `keyframe.setEase`, F9                                      |
| 3   | New animations are linear                                                                          | `writeKey`                                                  |
| 4   | The panel can't start an animation, type a value or a time, nudge, cut or duplicate                | `usePanelRows`, `PropertyRow`                               |
| 5   | Rows are ambiguous ("X" is Position and Pivot) and show raw numbers (scale 1, not 100%)            | `KeyField` has no unit, format or full name                 |
| 6   | The graph can't zoom, has no speed view and no readout, and is flat between equal values           | `valueScale`, `handleSpots`                                 |
| 7   | Values are only numbers, colors and steps, so gradients can't be keyed                             | `KeyValue`, `KeyTrack.blend`                                |
| 8   | The list of curves is closed: no addon curves, no saved ones                                       | `KeyEase`, `EASE_PRESETS`                                   |
| 9   | Only clips have keys; track and master volume lines repeat the commands                            | `sound.line.commands.ts`                                    |
| 10  | Emptying a clip's keys is written by hand in 13 places, in 9 modules                               | every `delete clip.animation`                               |
| 11  | A module's reaction to a change (`afterWrite`) runs only for `keyframe.*` commands                 | `element.setProps`, `mask.update`, `mask.setPoints` skip it |
| 12  | An animated mask slows down with the square of its points: 6 ms per frame at 100, 94 ms at 300     | `withPath` copies every container once per track            |
| 13  | `fieldOf` builds every field of the clip to find one, once per path written                        | `keyframe.fields.ts`                                        |

## Goals

1. **Editing:** everything in problems 1 to 6 works as an After Effects user expects.
2. **Extending without touching the core.** A module or addon can, through public points only: make its
   own values keyable, make its own things hold keys, animate any plain value, and add curves.
3. **One way in.** Every module reads and writes keys through one public API, and a field describes
   itself (name, unit, range, format) once, for the panel, the inspector and agents.
4. **Safe data.** Everything playback needs is saved in the project as plain data. Removing an addon
   never breaks a project's playback.
5. **Speed.** Reading a clip's values grows in line with its number of keys and points, not faster.
6. Preview, `preview_capture_frame` and export agree on every frame, and agents can do all of it.

## Non-goals

- In / Out / Loop presets, text by letter, stagger between clips. They are the next motion graphics
  stages and will use this core.
- Position as one value with curve handles on the canvas. Follow path already moves clips on curves.
- Expressions, linking clips, motion blur, roving keys, "continue at the last speed" loops.
- Keys on transitions, motion paths and composition settings. The core allows them (see Owners); nothing
  here adds them.
- Keys on the words of a text, on fonts, and on a solid's width and height (use Scale).
- A preference for the default curve.

## Anti-goals

- Fails if an existing project plays, sounds or exports differently after it's opened.
- Fails if preview and export disagree about a value at a time.
- Fails if a drag writes to the project on every move or renders React per frame (rules 15, 24).
- Fails if adding a keyable value, a curve or a key owner needs a change in `project`, `animation` or
  `keyframe`.
- Fails if the core knows a module's names. No `sound.`, `masks.` or `grade.` path in `animation` or
  `keyframe` code, except in descriptions for agents. `transform.x` and `transform.y` stay in the
  canvas motion path, which is about position.

## Approaches

| Approach                     | What it is                                                                                                            | Trade-off                                                                                                                         |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| A. Fix the workflow          | Problems 1 to 5 on the code as it is                                                                                  | Smallest. Curves stay basic, and extending stays hard                                                                             |
| **B on a new core (picked)** | All 13 problems. A new core module declares, reads and writes keys; the curve model stays "progress between two keys" | Touches every module that writes keys once. Later features get cheaper                                                            |
| C. After Effects' key format | Each key stores its speed in and out; position is one value with canvas handles                                       | Speeds only mean something for numbers. Gradients, shapes and addon values would need a second system, and extending is the point |

The owner agreed to a rebuild and asked which was better, then approved B on a new core.

**Why progress curves are enough for easing on both sides.** A segment's bezier has two handles. The
first leaves the key on the left, the second arrives at the key on the right. So "ease into this key"
edits the second handle of the segment before it, and "ease out" the first handle of its own. Nothing new
has to be stored.

## How it fits together

```
project     (core)     the data and the maths: KeyTrack, curves, blending, clocks. Pure functions.
   ^                   Preview and export need only this.
animation   (core, NEW)  who holds keys, what can be keyed, and the one way to write them.
   ^                   Points: keyOwners, keyTargets.
element     (core)     declares its fields as keyable; element.setProps writes keys through animation
audio, speed, tint,    declare their own fields in keyTargets
mask  (features)
sound (feature)        declares track and master volume lines in keyOwners
   ^
keyframe    (feature)  the commands, tools, panel, graph, curves strip, motion path.
                       Point: easePresets.
```

**Why a new core module and not more of `project` or `keyframe`:** `element.setProps` is core and has to
write keys through the shared way in, and core can't require the feature `keyframe`. `project` can't own
points about elements and modules. `project` keeps the maths because its own speed ramps and follow path
use it, and playback must not depend on a registry.

## The data

In `project/project.types.ts`. Everything is plain JSON.

```ts
/** A value a key can hold: any plain data. */
export type KeyValue = number | string | boolean | KeyValue[] | { [key: string]: KeyValue };

export type KeyEase =
  | { kind: "linear" }
  | { kind: "hold" }
  | { kind: "bezier"; x1: number; y1: number; x2: number; y2: number }
  | { kind: "named"; name: "bounce" | "elastic" }
  /** NEW. A bezier whose handles are in the value's own units, from their keys (numbers only). */
  | { kind: "value"; x1: number; v1: number; x2: number; v2: number }
  /** NEW. Springs past the target and settles on it exactly. */
  | { kind: "spring"; bounces: number; decay: number }
  /** NEW. Jumps in `count` equal steps. */
  | { kind: "steps"; count: number }
  /** NEW. Any shape: beziers end to end from (0,0) to (1,1). */
  | { kind: "curve"; parts: EasePart[] };

/** One bezier of a `curve`, in the unit square: two control points and its end. */
export interface EasePart {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x: number;
  y: number;
}

export type KeyLoop = "loop" | "pingpong" | "offset";

export interface KeyTrack {
  blend: "number" | "color" | "step" | "mix"; // "mix" is NEW
  shared?: true;
  min?: number;
  max?: number;
  /** NEW. A mix whose progress stays between its two keys, for values an overshoot would break. */
  bounded?: true;
  /** NEW. A number that wraps instead of stopping at its range (360 for rotation). */
  wrap?: number;
  /** NEW. Before the first key. Missing means hold. */
  before?: KeyLoop;
  after?: KeyLoop; // "offset" is NEW
  keys: Keyframe[];
}
```

`Keyframe`, `Clip.animation`, `Clip.animationOrigin` and the volume lines' places
(`track.mix.volumeLine`, `master.volumeLine`) don't change. Keys stay on the clip's own time.

### Blending

Each `blend` has one entry in the `BLENDS` table (`project/logic/blend.ts`). The one for `mix` follows one
rule, member by member:

- two numbers: `a + (b - a) * p`
- two `#rrggbb` strings: per channel, clamped
- two lists of the same length, or two objects with the same keys: each member by this same rule
- anything else (other strings, booleans, a different shape): `a` until the next key

`number` and `color` tracks keep their faster paths. With `bounded`, `p` is kept in 0 to 1 first.

An addon's value therefore needs no code to blend, only plain data with a stable shape. That is why
there is no point for blend rules: a rule supplied by an addon would leave a project unplayable without
it.

### Curves

`easeProgress(ease, u)` stays the one function for progress, and asks `EASE_KINDS` (see Patterns). The new
kinds:

| Kind     | Progress at `u` (0 to 1)                                                   | Limits                                                                           |
| -------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `spring` | `1 - (1 - u) * exp(-decay * u) * cos(2π * bounces * u)`                    | `bounces` 0 to 10, `decay` 0 to 12                                               |
| `steps`  | `floor(u * count) / count`, and 1 at `u = 1`                               | `count` 1 to 100, whole                                                          |
| `curve`  | the part that holds `u`, solved as a bezier                                | 1 to 16 parts, each at least 0.000001 wide; the last ends at (1, 1); `y` is free |
| `value`  | not a progress. The value is a bezier through `a`, `a + v1`, `b + v2`, `b` | `x1`, `x2` as a bezier's; only on `number` tracks                                |

`value` exists because progress times "no change" is always no change. It lets a value leave and come
back between two equal keys. `easeProgress` gives linear progress for it, and `trackValue` handles it for
numbers. A command that puts it on another kind of track fails with `animation.invalid_value`.

**Handles past the ends.** Today `x1` and `x2` must be between 0 and 1. That is stricter than needed: what
matters is that time never goes back. The rule becomes `x1 >= 0`, `x2 <= 1` and
`x2 - x1 >= -sqrt(x1 * (1 - x2))`, checked by the schema for `bezier`, `value` and each part of a `curve`
(on the part's own span). `easeProgress` stops clamping `x`. Every curve saved today passes and plays the
same. Without this, splitting a strong curve is off by up to 17% of the move. With it, a test of 7,710
splits stayed within 0.00001. Handles the user drags stay between the two keys, as now; when moving one
would make time go back, the other is brought between the keys too.

`mirrorEase` also mirrors `value` (`x1 ← 1 - x2`, `v1 ← v2`, `x2 ← 1 - x1`, `v2 ← v1`) and `curve`
(parts reversed, each point `1 - x, 1 - y`). `named`, `spring` and `steps` stay as they are when
reversed, as `named` does today.

Anything that scales the values of a track (resizing a composition, `scaleMasks`) also scales `v1` and
`v2`. Both go through one helper, `scaleTrack(track, k)`. Adding a constant to values needs no change.

### Loops

`before` and `after` each take `loop`, `pingpong` or `offset`. `offset` starts each lap where the last
one ended: the value adds `laps * (last - first)`. It works on `number` tracks; on others it plays as
`loop`. A track with `wrap` keeps an out-of-range result by wrapping it (rotation can turn forever),
every other number stops at its range as now. `keyMoments` lists the repeats on both sides, since export
samples sound there. It also lists the jumps inside a `steps` segment and the ends of a `curve`'s parts,
or export and preview would turn a jump into a slope of up to 100 ms. On ping-pong's way back a mirrored
jump is listed 1 µs later. Known gap: a jump that falls on a key's own time (a hold, the last step) still
samples as a slope there, and at the first seam of a loop.

### Adding a key without changing the motion

`writeKey` changes only when it inserts between two keys:

1. The segment is split at that time. `splitEase(ease, u, change)` returns the curve for each half, as its
   kind says:
   - `linear`, `hold`: the same on both halves.
   - `bezier`: cut exactly (de Casteljau), each half scaled back to 0 to 1. A half of a strong curve can
     end up with a handle past its segment (`x1` up to 4/3, `x2` down to -1/3); see Handles past the ends.
   - `value` and `curve`: cut exactly, in their own units.
   - `named`, `spring`, `steps`: can't be cut. Both halves take the curve, as today, so adding a key
     there changes the motion.
   - A `curve` half with several parts that ends exactly where it starts can't be held by any kind: it
     becomes linear, which changes the motion too. With almost no change but not none, it is still scaled.
   - A bezier half whose own value change is almost nothing (under `FLAT_CHANGE` of the segment's) can't be
     scaled back. On a number track it becomes `value`, which can hold it. On others it becomes linear.
2. The key on the left takes the first half and the new key takes the second, or the `ease` the caller
   gave.
3. When the new key's value is the one the curve already had, and both halves have handles, it is marked
   `smooth`.

Inserting before the first key takes the first key's curve. Adding after the last key takes the last
key's curve. A `value` curve is the exception: outside the keys a held value runs linear, or the curve
would start a bump. Updating a key that is already on the frame works as now.

A curve is a multiple of the change between its keys, so when an edit gives a segment another change (a
value edited, the next key removed, replaced by a moved one, or a new one pasted or inserted between), a
tall curve on a number track keeps its size in the value's own units and the difference is added evenly:
`y' = x + (y - x) * oldChange / newChange`. Tall is a height outside -1 to 2, so every preset still scales
with the change. On a new change of about 0 a `bezier` becomes `value` and a `curve` with several parts
becomes linear; on values that aren't numbers, a `curve` over 1 / `FLAT_CHANGE` tall becomes linear.

`writeSpan` is reordered to use this: insert the two edge keys first (the split keeps the outside as it
was), make the one before the span linear (or a cleared span would play half of the old curve), then
replace what lies between them. That also fixes strokes next to an eased stretch, which today
change shape outside the span.

### Animated masks

Today a path mask has six tracks per point. It gets one track for the whole shape:

- **Path:** `masks.<id>.shape.points`. **Blend:** `mix`. **Value:** the same record the mask stores,
  `{ [pointId]: { x, y, inX, inY, outX, outY } }`.
- **A star's number of points is keyed at the same path**, as a `number` track. A mask has one or the other,
  never both, and code tells them apart in one place: `isShapeTrack(path, track)` in
  `project/logic/mask.ts`, true for a `mix` track there. `scaleMasks` and the mask module use it. The path
  stays because it is where the value is stored, so reading needs no special case.
- A point can still move on its own: the six `masks.<id>.shape.points.<pid>.<coord>` tracks remain, and
  win over the whole shape for that point. Every coordinate stays keyable, for agents and for the user:
  right-click a point on the canvas, **Animate this point on its own** (`mask.animatePoint`, tool
  `mask_animate_point`). It copies the point's numbers out of every key of the shape, with the same
  times, curves and repeats, so nothing moves; without a shape track it keys the six at `at`. Stage 3
  declares these fields `quiet`, so the Add menu leaves them out.
- `mask.setPoints` with `at` writes one key on the shape track. A coordinate with its own track gets its
  key there instead. No key is added to a shape track where that would move the whole mask (loops,
  `spring`, `steps`…). A point moved past the ends of a repeating track is keyed at the matching time
  inside the keys. Inside a curve that can't be cut, the other points are affected. The Path diamond keys
  the point tracks only when every one has a track and there is no shape track.
- Inserting a point adds it to every key of the shape, placed by `insertPoint` on that key's shape, so
  no shape changes. When points have tracks of their own, it is placed at every key time of the path, as
  now, and the neighbors' own handle tracks are updated. Tracks that move alike (same times, curves,
  repeats) hand these to the shape track, on insert and on convert.
- Removing a point removes it from every key, with its own tracks.
- `mask.convert` and `automask.toPath` write one shape track.

**Old projects need no conversion.** What they saved is exactly the "point on its own" form, so they open
and play as before, with one row per coordinate, and the new reader makes them fast too.

### The project file

Version 8, written only when the document uses something new: a `mix` track, `before`, `offset`, `wrap`,
`bounded`, one of the four new curves, or a handle past its segment. Any other project keeps its current version. On opening, a key
track that isn't valid (`keyTrackSchema`, new in `keys.schema.ts`) is dropped with a warning and the rest
of the project opens, as broken grades are handled today. This covers clips, stored grade versions and
volume lines. What can be repaired is kept: keys out of order are sorted, and a key with no id, or one
that repeats in its track, gets a new one.

## Reading values fast

`animatedClip(clip, time)` keeps its name, meaning and 15 callers. Inside, `project/logic/plan.ts` turns a
clip's `animation` into a tree by path, once, and keeps it in a `WeakMap` keyed by the `animation` object
(as `ramp.ts` does for its tables; the object is never changed in place). Reading a time walks the tree
and copies each container once.

- A whole value is applied before the tracks under it, so a point's own track wins over its shape.
- The keys around a time are found by binary search.

| Case, 20 keys per track, same script and machine | Now     | Target       |
| ------------------------------------------------ | ------- | ------------ |
| 6 ordinary tracks                                | 0.01 ms | no slower    |
| Mask, 100 points, per-point tracks               | 6.1 ms  | under 1 ms   |
| Mask, 300 points, per-point tracks               | 94 ms   | under 3 ms   |
| Mask, 300 points, one shape track                | —       | under 0.5 ms |

The script is not part of the project. The numbers go in the change's description.

## The `animation` module

Tier `core`, requires `project`. No UI and no commands.

### Points

```ts
/** What of a clip can be keyed. Moves here from `keyframe`. */
export const keyTargets = definePoint<KeyTarget>("animation.targets", { keyOf: (t) => t.id });

/** What can hold keys besides a clip. */
export const keyOwners = definePoint<KeyOwnerKind>("animation.owners", { keyOf: (k) => k.kind });
```

### Owners

A key is named by `{ ownerId, path, keyId }`. `ownerId` is a clip id, or the id of anything a kind in
`keyOwners` recognises. Ids are unique across the document (`createId`), so no kind is needed next to it.

```ts
export interface KeyOwnerKind {
  /** `"clip"`, `"sound.track"`, `"sound.master"`, an addon's. */
  kind: string;
  /** The owner with this id, or undefined when it isn't one of this kind. */
  find(state: ProjectState, id: string): KeyOwner | undefined;
  /** Every owner of a composition with at least one key: what "all animated" lists. */
  animated(state: ProjectState, compositionId: CompositionId): readonly KeyOwner[];
}

export interface KeyOwner {
  id: string;
  kind: string;
  /** The name the panel shows. A clip has none here: the panel asks its element, as today. */
  label?: string;
  /** Whether its keys are sound: such owners also show on the Sound page. */
  sound: boolean;
  /** Its key tracks by path. */
  animation: Readonly<Record<string, KeyTrack>>;
  /** Timeline times its keys may take: `end` is the last one. */
  start: Micros;
  end: Micros;
  /** One frame of its composition: half of it is how close two keys merge. */
  frame: Micros;
  /** From timeline time to the time its keys are on, and back. */
  toKeyTime(time: Micros): Micros;
  toTimeline(t: Micros): Micros;
  /** Its keyable fields. */
  fields: readonly KeyField[];
  /** A field's value at a timeline time. */
  read(field: KeyField, time: Micros): KeyValue;
  /** Stores its tracks in a draft; none means no keys. */
  write(draft: ProjectState, animation: Record<string, KeyTrack> | undefined): void;
  /** What the clip owner runs its targets' `afterWrite` in. */
  afterWrite?(ctx: CommandContext, paths: readonly string[]): Promise<void>;
}
```

The module contributes the kind `clip` itself. It gives no `label`, since naming a clip needs `element`,
which requires this module; the panel already asks the element registry. Its fields come from `keyTargets`, its clock is
`contentTime` / `timeOfContent`, and `read` is `field.read(animatedClip(clip, time))`.

`sound` contributes two kinds, stored where they are today:

| Kind           | `ownerId`         | Path              | Stored at                     | Clock         |
| -------------- | ----------------- | ----------------- | ----------------------------- | ------------- |
| `sound.track`  | an audio track id | `mix.volumeDb`    | `track.mix.volumeLine`        | timeline time |
| `sound.master` | a composition id  | `master.volumeDb` | `composition.mix` master line | timeline time |

Both read 0 dB with no keys, run from 0 with no end (`Number.MAX_SAFE_INTEGER`), and don't loop.

### Fields

```ts
export interface KeyField {
  path: string;
  /** Full name: "Position X", "Outline color". Clear on its own. */
  label: string;
  /** The section it belongs to, for the Add menu: "Transform", "Outline". */
  section: string;
  blend: KeyTrack["blend"];
  shared?: true;
  min?: number;
  max?: number;
  bounded?: true;
  wrap?: number;
  /** How a number shows: stored × scale, with a unit and a step. */
  display?: { scale?: number; unit?: string; step?: number };
  /** Allowed values of an enum, with their labels. */
  values?: readonly string[];
  labels?: Readonly<Record<string, string>>;
  /** Checks a value of a `mix` field. Required for those. */
  schema?: z.ZodType<KeyValue>;
  /** The curve its first key gets. Missing means `ease`. */
  firstEase?: KeyEase;
  loops?: false;
  group?: { prefix: string; label: string };
  /** Keyable, but left out of the Add menu (each point of a mask). */
  quiet?: true;
  /** Brings the values of all keys to one shape after a write, so they blend. */
  conform?(values: readonly KeyValue[]): readonly KeyValue[];
  read(clip: Clip): KeyValue;
  commitStatic(ctx: CommandContext, ownerId: string, value: KeyValue): Promise<unknown>;
}
```

`KeyTarget` keeps its shape: `{ id, fields(clip, track), afterWrite?(ctx, ownerId, before) }`. For owners
that aren't clips, `read(clip)` is never called (`KeyOwner.read` answers) and `commitStatic` may do
nothing.

**Names come from the panel's layout**, so nobody writes them twice. Where they read badly without
their row, `PropUi.name` gives the full name, and `display` can name the two sides of a pan. `element` builds a field's label from
the row or section it sits in: row "Position" and field "X" give "Position X"; group "Outline" and field
"Color" give "Outline color"; a field whose own label is already unique in the element keeps it ("Size").
`section` is the section's title. `display` comes from the `PropSpec` (`display`, `unit`, `step`).

### API

```ts
export interface AnimationApi {
  /** The owner with this id, or undefined. */
  owner(state: ProjectState, id: string): KeyOwner | undefined;
  /** Every owner with keys in a composition. */
  animated(state: ProjectState, compositionId: CompositionId): readonly KeyOwner[];
  /** One field of an owner, or undefined when it can't be keyed. */
  field(owner: KeyOwner, path: string): KeyField | undefined;
  /** Writes tracks, makes values static where a track went, then runs `afterWrite`. */
  write(ctx: CommandContext, edits: readonly KeyEdit[]): Promise<void>;
}

/** The new state of some tracks of one owner; undefined removes the track. */
export interface KeyEdit {
  ownerId: string;
  tracks: Record<string, KeyTrack | undefined>;
  /** Where a track went: the value its field keeps, a number brought into its range as playing does. None without a field. */
  statics?: Record<string, KeyValue>;
}
```

- Owners are cached per project state (`WeakMap<ProjectState, Map<string, KeyOwner>>`, created in `setup`)
  and forgotten when a point changes, so `field` is a lookup and never rebuilds a clip's fields. A state
  is never changed in place, so nothing can go stale.
- `write` checks everything first and changes nothing if any part fails. It runs `conform`, stores in one
  `ctx.mutate`, runs `commitStatic` (a whole value's before those inside it), then the `afterWrite` of each target whose tracks changed. All in the
  calling command, so one undo step.
- Also exported: `keyAt(owner, field, time, value, ease?)`, which gives the track with a key there
  (inheriting the curve as above) and the key; `emptyTrack(field)`; `requireOwner`, `requireField`,
  `requireKey` and `checkKeyValue`.

**When a module uses which:**

| It wants to…                                                                                                         | It uses                                     |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| add, change or remove keys                                                                                           | `animation.write`                           |
| drop or swap tracks together with their thing (a deleted mask, a grade version, a detached path) in its own `mutate` | `setAnimation(clip, tracks)` from `project` |
| read a clip's values at a time                                                                                       | `animatedClip` from `project`               |

`setAnimation` stores the tracks or removes the key when none is left. It replaces the 13 hand-written
copies, so `delete clip.animation` appears once in the code.

**Errors:** `animation.owner_not_found`, `animation.not_keyable`, `animation.key_not_found`,
`animation.invalid_value`. They replace the `keyframe.*` codes of the same meaning.

### How an addon uses it

```ts
// 1. Make a value of a clip keyable. An element's own numbers, colors, enums, booleans and
//    gradients need nothing: declaring them is enough.
ctx.contribute(
  keyTargets,
  defineKeyTarget({
    id: "glow.keys",
    fields: () => [
      keyField.number({
        path: "glow.amount",
        label: "Glow amount",
        section: "Glow",
        shared: true,
        range: GLOW_AMOUNT,
        display: { scale: 100, unit: "%" },
        read,
        commitStatic,
      }),
    ],
  }),
);

// 2. Animate a value with a shape of its own.
keyField.mix({
  path: "chart.bars",
  label: "Bars",
  section: "Chart",
  schema: chartBars,
  read,
  commitStatic,
});

// 3. Add a curve. It is data, so projects that use it play without the addon.
ctx.contribute(
  easePresets,
  defineEasePreset({
    id: "acme.soft",
    label: "Soft",
    order: 200,
    ease: { kind: "spring", bounces: 2, decay: 6 },
  }),
);

// 4. Give something else keys: contribute defineKeyOwner({ … }) to keyOwners.
```

With 1, 2 or 4, the panel, graph, copy and paste, curves and every agent tool work with no more code.
For 1, `glow` must be stored under its own key on the clip, as `sound` is.

## Patterns, constants and reuse

Everything exists once, where you'd look for it. A pattern is used only where it removes real copies.

### Strategy: one table per thing that varies

Today "what kind of curve is this?" is asked with `ease.kind === …` in nine files, and "what kind of
value?" with `blend === …` in six. Adding a kind means finding them all. Each becomes one table, and the
rest of the code asks the table.

```ts
/** What a kind of curve can do. One file per kind in `project/logic/ease/`. */
export interface EaseKind<E extends KeyEase> {
  schema: z.ZodType<E>;
  /** Its numbers with their ranges: the schema, the key editor and the tool descriptions read them. */
  params: Readonly<Record<string, { label: string; min: number; max: number; step: number }>>;
  progress(ease: E, u: number): number;
  /** The curve of each half when a key is added at `u`. */
  split(ease: E, u: number, change: number | undefined): readonly [KeyEase, KeyEase];
  mirror(ease: E): E;
  /** Only where it differs from the usual: */
  valueAt?(ease: E, u: number, from: number, to: number): number;
  scale?(ease: E, k: number): E;
  jumps?(ease: E): readonly number[];
  movesBetweenEqualKeys?: true;
}

/** The compiler refuses a new kind until it is here. */
export const EASE_KINDS: { [K in KeyEase["kind"]]: EaseKind<Extract<KeyEase, { kind: K }>> };
```

`easeProgress`, `splitEase`, `mirrorEase`, `scaleTrack`, `keyMoments`, `isStill` and the Zod schema become
short functions over this table.

| Table          | Where                       | Chosen by         | Answers                                                                     |
| -------------- | --------------------------- | ----------------- | --------------------------------------------------------------------------- |
| `EASE_KINDS`   | `project/logic/ease/`       | `ease.kind`       | progress, split, mirror, scale, jumps, ranges                               |
| `BLENDS`       | `project/logic/blend.ts`    | `track.blend`     | the value between two keys; what the graph draws (value, progress, nothing) |
| `LOOPS`        | `project/logic/loops.ts`    | `before`, `after` | which time and lap plays; `trackValue` and `keyMoments` share it            |
| `VALUE_CHECKS` | `animation.guards.ts`       | `field.blend`     | whether a value may be stored                                               |
| `VALUE_CELLS`  | `keyframe/ui/ValueCell.tsx` | the field's kind  | which `@/ui` control edits it in the panel                                  |
| `GRAPH_VIEWS`  | `keyframe/logic/views.ts`   | Value or Speed    | what the graph draws, its axis, and what dragging a handle means            |

**The tables of curves and blends are closed on purpose.** They aren't points an addon can add to, because
playback would then need the addon. Addons add curves as data (`easePresets`).

### Factory: declaring instead of repeating

`audio`, `speed`, `tint` and `mask` each build their fields by hand, repeating `blend`, `shared`, the
range and the way back to a static value. They use factories instead, in the house style of
`defineElement` and `prop.*`:

- `keyField.number(…)`, `.color(…)`, `.step(…)`, `.mix(…)`: a complete `KeyField` from what is particular to
  it. Each asks only for what its kind needs, so a `mix` without a schema doesn't compile.
- `defineKeyTarget`, `defineKeyOwner`, `defineEasePreset`: typed declarations, as `defineJunctionKind` is.
- `lineOwner({ kind, label, find, line, store })`, inside `sound`: makes both volume line owners, which
  differ only in where the line is stored.

### One editor for every key command

Remove, move, set values, set curve and scale each repeat the same loop: group the keys by owner and
field, check that each exists, build the new tracks, write. Ease and duplicate would make it seven. They
share `editKeys`, and each command keeps only what is its own:

```ts
/** Runs `change` on every track the keys are on, then writes them all in one step. */
export function editKeys(
  ctx: CommandContext,
  keys: readonly KeyRef[],
  change: (at: {
    owner: KeyOwner;
    path: string;
    /** Undefined when nothing declares the path any more: its keys can still go, move and ease. */
    field: KeyField | undefined;
    track: KeyTrack;
    picked: readonly Keyframe[];
  }) => KeyTrack | undefined,
): Promise<void>;

// keyframe.remove
await editKeys(ctx, input.keys, ({ track, picked }) => withoutKeys(track, idsOf(picked)));
```

### One list of actions

The toolbar, the right-click menu, the shortcuts and the tooltips each name the panel's actions today. One
list, `KEY_ACTIONS` in `keyframe.actions.ts`, holds each action once: id, label, icon, shortcut, when it's
available, what it runs. All four are made from it, so a shortcut can't differ from its tooltip. Shortcuts
are matched with core's `matchKeybinding`.

### One way to see handles

Easing one side, dragging a handle, aligning a smooth key and the speed view all need "where are this
segment's two handles, and what curve do these handles make?". Two functions in `project/logic/handles.ts`
answer it, always in time (0 to 1) and in the value's own units:

- `segmentHandles(ease, change)` gives `{ out: { x, v }, in: { x, v } }`, or nothing for a curve without
  handles.
- `easeOfHandles(handles, change)` gives a `bezier`, or a `value` curve when the value doesn't change.

Colors, gradients and shapes use a change of 1, since they draw progress. Outside the
`ease/` folder, no other code reads `x1` or `y1`.

### Constants

No number with a meaning is written inside the code. Each has a name, a one-line reason, and one home:

> **Changed on 2026-12-28, at the user's request:** the home is one file per module, `<name>.config.ts`, exporting one
> object (`keyframeConfig`, `projectConfig`). From stage 2 on it replaces the constants and layout files in this
> table; the values stay.

| Home                                   | Holds                                                                                                                                                                                                                     |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EASE_KINDS[kind].params`              | Each curve's ranges: `bounces` 0 to 10, `decay` 0 to 12, `count` 1 to 100                                                                                                                                                 |
| `project/logic/ease/ease.constants.ts` | `EASE_AMOUNT` 0.42 (the Ease preset is built from it), `LINEAR_HANDLES` 1/3 and 2/3, `EASE_DECIMALS` 4, `MIN_PART` 0.000001, `MAX_PARTS` 16, `FLAT_CHANGE` 0.0001, `ZERO_CHANGE` 1e-9, `TALL_BELOW` -1 and `TALL_ABOVE` 2 |
| `project/logic/key.paths.ts`           | `KEY_PATHS` (volume, pan, speed, position X and Y, progress), `isUnder(path, prefix)`                                                                                                                                     |
| `project/logic/sound.ts`               | `LEVEL_SAMPLING`: `step` 100 ms, `edge` 1 ms                                                                                                                                                                              |
| `element/logic/gradient.ts`            | `GRADIENT_STOPS` 2 to 8, read by the schema and by `matchStops`                                                                                                                                                           |
| `keyframe/keyframe.constants.ts`       | Behavior: `NUDGE` (1, and 10 with Shift), `MAX_SAMPLES`, `MIN_INFLUENCE` 0.001, zoom limits                                                                                                                               |
| `keyframe/keyframe.layout.ts`          | Pixels only, as today: sizes, pick distances, grid spacing                                                                                                                                                                |
| `@/ui` `lib/drag.ts`                   | `DRAG_PX` 3                                                                                                                                                                                                               |

`LEVEL_SAMPLING` fixes a trap: export (`envelope.ts`) and preview (`line.ts`) each have their own copy of
these two numbers, and sound only matches while the copies do.

### Reuse: what is merged or moved before anything new

| Repeated today                                                      | Becomes                                            | Used by                                          |
| ------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------ |
| Half a frame as the merge distance, 9 places                        | `keyTolerance(frame)` in `project`                 | `KeyOwner`, `element`, `mask`                    |
| `contentTime(clip, clampToClip(clip, at))`, 6 places                | `keyTimeAt(clip, at)` in `project`                 | the clip owner, `mask`                           |
| `animatedClip(clip, clampToClip(…))`, 6 places                      | `clipShownAt(clip, time)` in `project`             | `inspector`, `audio`, `tint`, `follow`           |
| "Is this curve not linear?", 5 places                               | `bends(key)` in `project`                          | `sound`, `keyframe`                              |
| `delete clip.animation`, 13 places                                  | `setAnimation` in `project`                        | 9 modules                                        |
| `"sound.volumeDb"`, under 3 names and as plain text                 | `KEY_PATHS.volume`                                 | `audio`, `sound`, `export`                       |
| The cut of a bezier, inside `insertPoint` for paths                 | `splitCubic(p0, p1, p2, p3, t)`, extracted         | paths, and every curve that can be cut           |
| "Is the user typing?", 4 copies                                     | `isTyping` in `core`                               | the app, `keyframe`, `sound`, `automask`         |
| `clamp`, `clamp01`, rounding to 4 decimals                          | `core/math`: `clamp`, `clamp01`, `lerp`, `roundTo` | every file this design changes                   |
| `isPlain`, 4 copies in `project`, one more in `element`             | `isPlainObject` in `core`                          | `project`, `element`, `inspector`, `subtitle`    |
| `report` in `keyframe`                                              | core's `report`, which already exists              | `keyframe`                                       |
| `` `${clipId}\|${path}\|${keyId}` `` typed by hand, 7 places        | `refId`, which already exists                      | `keyframe`                                       |
| Listeners, threshold and Escape of a drag, in 7 files of `keyframe` | `startDrag` in `@/ui`                              | every `keyframe` gesture and the panel's divider |

**Left alone:** `ui` keeps its own `clamp01`, because it may import nothing but React (rule 5). About 30
other gestures in the app repeat the drag code too, and `tint` and `transition` have small maths helpers of
their own. They work and this design doesn't touch them; they can move to the shared versions when someone
changes them.

### Not used, on purpose

- No class hierarchies or base classes: tables of plain functions do the same with less.
- No factory for what is made once (the registry, the stores): `setup` creates them, by rule 12.
- No setting for a constant until someone needs to change it.

## Commands and tools

All in `keyframe`, all undoable unless noted, all check everything before writing. `clipId` becomes
`ownerId` in every one.

| Command               | MCP tool               | Change                                                                                                                                           |
| --------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `keyframe.set`        | `keyframe_set`         | Any plain value. `ease` takes a curve (a preset id too from stage 2). Without it: the split curve, a neighbor's, or the field's first curve      |
| `keyframe.setMany`    | `keyframe_set_many`    | —                                                                                                                                                |
| `keyframe.remove`     | `keyframe_remove`      | —                                                                                                                                                |
| `keyframe.move`       | `keyframe_move`        | —                                                                                                                                                |
| `keyframe.setValues`  | `keyframe_set_values`  | Any plain value; `offset` stays numbers only                                                                                                     |
| `keyframe.setEase`    | `keyframe_set_ease`    | Preset ids of every source. `keyframe.unknown_curve`                                                                                             |
| `keyframe.easeKeys`   | `keyframe_ease_keys`   | **New.** `keys`, `side` (`in`, `out`, `both`), `amount` (0 to 1, default `EASE_AMOUNT`). Eases into and out of keys                              |
| `keyframe.duplicate`  | `keyframe_duplicate`   | **New.** `keys`, `delta`. Copies them that far away on the same fields, without touching the clipboard. Returns the new keys                     |
| `keyframe.writeSpan`  | `keyframe_write_span`  | Takes `spans` (`{from, to, points}`, one or more). Returns `keyIds` and `edgeKeyIds`                                                             |
| `keyframe.setLoop`    | `keyframe_set_loop`    | Replaces `setAfter`: `before` and `after`, each `hold`, `loop`, `pingpong` or `offset`; the one left out stays                                   |
| `keyframe.scale`      | `keyframe_scale`       | —                                                                                                                                                |
| `keyframe.clear`      | `keyframe_clear`       | —                                                                                                                                                |
| `keyframe.copy`       | `keyframe_copy`        | Not undoable                                                                                                                                     |
| `keyframe.paste`      | `keyframe_paste`       | `ownerIds`, and an optional `path`: puts keys copied from one field on another of the same `blend`. `keyframe.no_target`, `keyframe.many_fields` |
| `keyframe.toggleMode` | —                      | The user's view; not undoable                                                                                                                    |
| —                     | `keyframe_sample`      | —                                                                                                                                                |
| —                     | `keyframe_list_fields` | Adds `section` and `display`; takes any owner                                                                                                    |
| —                     | `keyframe_list_eases`  | Adds `source`: `built-in`, an addon's module id, or `saved`                                                                                      |

`mask.animatePoint` (`mask_animate_point`) is new, in `mask`: see Animated masks.

**Removed**, since the ones above do the same: `sound.setLineKey`, `sound.moveLineKeys`,
`sound.removeLineKeys`, `sound.writePass`, `sound.writePasses`, `sound.writeClipPass` and their tools. The
Sound page calls the `keyframe.*` commands with the track's or composition's id. Drawing, Touch and Latch
passes, dragging and deleting points work as before, except that a point dragged only up or down no
longer removes its neighbors within half a frame.

### `keyframe.easeKeys` exactly

For each key, on every kind of track except `step`:

- **Out** puts its own segment's first handle at `x = amount`, level with the key. The last key has no out
  side.
- **In** puts the second handle of the segment before at `x = 1 - amount`, level with the key. The first
  key has no in side.
- The other handle of the segment stays. A linear segment has its handles at 1/3 and 2/3, which moves the
  same. Handles are read and written with `segmentHandles` and `easeOfHandles`.
- A segment that is `hold`, `named`, `spring`, `steps` or `curve` is replaced only when the key that owns
  it (its left one) is among the keys given. So easing into a key never removes a hold the user put on the
  key before.
- With one key and nothing to change, it fails with `keyframe.nothing_to_ease`.

Handle numbers are rounded to four decimals, as dragged ones are. The preset **Ease** is built
from the same `EASE_AMOUNT`, so easing two neighbors gives exactly it, and the strip shows it as current.

### First curves

| Field                                 | Its first key gets                                    |
| ------------------------------------- | ----------------------------------------------------- |
| Every element field, masks, grades    | Ease                                                  |
| Clip volume, pan, volume lines, speed | Linear (a fade or a ramp is expected to be even)      |
| Progress, when a path is attached     | Linear, passed by `path.attach`, so the speed is even |

A mask shape written by `automask.toPath` or `mask.convert` is linear between keys, as now.

## What the user sees

### Keyframes view

```
┌ Showing: selected ▾ │ ⟨ ◆ ⟩  Ease in  Ease out  Ease │ Copy Paste │ Fit │ Motion path      Maximize ┐
│ ▾ Logo                      + Add │  ◆───────────◆            ◆                                     │
│   Position X        240 px  ‹ ◆ › │  ◆━━━━━━━━━━━◆                                                  │
│   Position Y          0 px  ‹ ◆ › │  ◆━━━━━━━━━━━◆                                                  │
│   Scale              85 %   ‹ ◇ › │              ◆────────────◆                                     │
│   Fill gradient      ▒▒▒    ‹ ◇ › │  ◆────────────────────────◆                                     │
│ ▸ Title                     + Add │                                                                 │
├───────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Between keys:  Linear  Ease in  Ease out  Ease  Snap  … Spring  Steps │ Saved: Logo pop  │ + Save  │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Every selected clip is listed**, with or without keys. A clip without keys shows its name and
  **+ Add**. With nothing selected: "Select a clip to animate it."
- **+ Add** opens a menu of the clip's fields by section, those with keys and the `quiet` ones left out. Picking one adds a
  key at the playhead. Grouped fields (a mask's, a correction's) are a submenu.
- **Names are clear** and values show as in the inspector ("85 %").
- **The value can be edited in place**, with the same meaning as in the inspector: it writes a key at the
  playhead. A number drags or types, a color opens the picker, a list opens a menu, a boolean toggles, a
  gradient opens the gradient editor. A shape shows "Shape" and isn't edited here.
- **Diamonds show their curves.** Each half has its own shape: straight for linear, curved in for eased,
  square for hold. The left half shows how the value arrives and the right half how it leaves.
- **Selected segments are drawn thicker**, so it's clear what the strip will change.
- **"All animated"** also lists volume lines with keys, by track name and "Master".

### Selecting, moving, typing

| Action                 | How                                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| Edit one key exactly   | Double-click it, or Enter: a small popover with **Time**, **Value** and **Curve** numbers |
| Nudge                  | Alt+Left / Alt+Right one frame; with Shift, ten                                           |
| Nudge values (Curves)  | Alt+Up / Alt+Down one step of the field; with Shift, ten                                  |
| Previous / next key    | Shift+J / Shift+K, over the listed rows                                                   |
| Ease                   | F9 both sides, Shift+F9 into, Ctrl+Shift+F9 out of (After Effects' own)                   |
| Copy, cut, paste       | Ctrl+C, Ctrl+X, Ctrl+V                                                                    |
| Paste on another field | Right-click a row: **Paste keys here**                                                    |
| Duplicate              | Alt+drag a key, or Ctrl+D to put copies at the playhead                                   |
| Select all listed keys | Ctrl+A                                                                                    |
| Delete                 | Delete or Backspace                                                                       |

They work while the last click was in the panel, as Delete does now, and never reach the clips then. F9
keys, Shift+J and Shift+K also work from the app's keybindings. Cmd stands for Ctrl on a Mac. Shift+J and Shift+K
follow After Effects' J and K (Alt won't do: on a Mac, Option+J types another character); K alone keeps switching the view, and J and L stay free for shuttling.

With several keys selected, the popover's Time moves them together from the earliest, Value sets all of
one field, and a mixed value shows empty.

Alt+drag on a key duplicates. Alt+drag on the ends of the bracket still stretches.

### The curves strip

It applies to **segments**, not keys:

- Two or more neighbors selected on a row: the segments between them.
- One key: the segment after it. The last key: the one before it.
- Selected keys with others in between: the segment after each.

It lists built-in curves, then addons', then **Saved**. Two new built-ins: **Spring** (3 bounces, decay 5)
and **Steps** (6). They also appear in transitions' Ease option, which reads the same list.

**+ Save** is on when the selected segments share a curve of your own. It asks for a name. Right-click a
saved curve to rename or delete it. Saved curves are the user's own, kept with the app and not in the
project (`createSavedStore`, as sound presets are); a key that uses one stores its shape, so deleting it
changes nothing. Agents can list and use them, but not save or delete them. A `value` curve can't be
saved, since it's in one field's units; the button says so.

### The graph

```
┌ Value │ Speed ────────────────────────────────────────────── Fit values ┐
│ 300 px ┤                         ╭──────◆                               │
│        │                     ╭───╯     ┌───────────────┐                │
│ 200    ┤                 o───╯         │ 0:01.20  240 px│                │
│        │            ╭────╯             └───────────────┘                │
│ 100    ┤      ╭─────╯                                                   │
│   0    ┤ ◆────o                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

- **Zoom and pan values:** Alt+wheel zooms around the pointer, a middle-button drag pans, and **Fit
  values** goes back. Each curve keeps its own scale, so X and opacity still share the graph; the zoom is
  one factor over all of them.
- **A real axis** for the primary curve: values at round steps, with units.
- **A readout** next to the pointer while dragging a key or a handle: time and value, or speed.
- **Handles on every shown curve's selected keys**, not only the primary's.
- **Between equal values**, dragging a handle up or down turns the segment into a `value` curve.
- **Speed view:** the curve is how fast the value changes, in units per second. Dragging a handle up or
  down sets the speed at that side of the key, and sideways sets how far its influence reaches. It edits
  the same handles: speed out = `(y1 / x1) * change / length`. Influence is at least 0.1%. Keys move in
  time only.
- **Colors, gradients and shapes get a curve too.** They have no single value, so the graph draws
  progress: each key is one step higher than the last. Their easing can be shaped with handles like any
  other. Stepped fields still have none.

### Gradients

A gradient gets a diamond in the inspector and a row in the panel: text fills, solids, and any element
with `prop.gradient`. Its track is `mix` and `bounded`. `conform` gives every key the same number of
stops, by adding stops that don't change how it looks: the widest gap is cut in half with the color it
has there, until the counts match (at most 8). Linear to radial switches at the next key.

### Loops

A row's right-click menu gets **Before the first key** and **After the last key**, each Hold, Loop,
Ping-pong or **Loop and add up**. The last is offered for numbers only.

## Build order

Five stages, each its own plan. Each ends working, with `pnpm typecheck`, `pnpm lint` and `pnpm test`
passing and its READMEs updated.

| Stage | What                                                                                                                                                                                               | The user sees                                                            |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 1     | **Core.** Data, blending, the four curves, splitting, loops, the fast reader, file version 8, the `animation` module, `ownerId` everywhere, volume lines as owners, mask shape tracks, clear names | Adding a key keeps the motion. Clear row names. Fast masks               |
| 2     | **Easing (done).** `easeKeys`, F9 keys, first curves, the strip on segments, diamonds that show their curves                                                                                       | Easing works on both sides, and new animations look right from the start |
| 3     | **Panel.** Add, editing in place, the key popover, nudge, cut, duplicate, paste on another field, loops menu                                                                                       | A whole animation can be made without leaving the panel                  |
| 4     | **Graph.** Zoom, axis, readout, all handles, `value` curves, speed view, progress curves                                                                                                           | Curves with real control                                                 |
| 5     | **Curves and gradients.** `easePresets`, Spring and Steps, saved curves, gradient keys                                                                                                             | Your own curves, animated gradients                                      |

Stage 1 is the large one, and nothing else starts before it. It begins with the table in Reuse: merging what
is repeated, with no change in behavior, so everything after builds on one version of each. Then `project`
(the tables, the new data, playback still the same), then `animation` with the clip owner, then each writer moved over, then volume lines, then
masks.

### After stage 1

Stage 1 is done. What it settled or left for later, so the next stages don't have to find it again:

- **Stage 3:** Reverse on two of three keys leaves the last one without its curve to the third. A key that
  is dragged drifts slightly from whole frames far into a long timeline, because `frameDuration` rounds up.
- **Stage 4:** a half that is nearly flat gets very tall handles when its curve is cut.
- **Stage 5:** a half with several parts that ends exactly where it starts becomes linear when it is cut.
- A speed key that is dragged lands elsewhere than where it is let go, since the ramp changes under it.
- Steps on segments of over 20 minutes played backwards can slope instead of jumping.
- Masks named "Sky", "Sky" and "Sky (2)" give two rows that read alike.

Stage 2 is done. Where it differs from this document, and what it left:

- The buttons are **Ease**, **Ease into key** and **Ease out of key**: the strip's Ease in and Ease out
  are whole curves and mean the opposite.
- The first and last key have one side, and both halves of their diamond take its shape.
- Easing writes `bezier` curves made from `projectConfig.ease`, so it never raises the file's version.
  A `value` curve keeps its other side, and stays `value` between equal values unless both handles end
  up level. A curve between equal values shows eased although nothing moves.
- The last key's own curve, which no segment shows but a key added after it goes on with, takes the new
  curve when the last key is picked: a preset, or easing out of it, which also softens its own start.
  Not picked, it follows the one before it when that changes, if both were the same.
- One side of a key's shape is `keyShapes` / `KeyShapes` (`KeySides` is `in`, `out` or `both`).
- The easing keys do nothing on a page whose timeline has no keyframe panel (Subtitles).
- A path's Progress keyed by hand after its keys were cleared, and the first key of a mask's whole
  shape made by `mask.setPoints`, ease.
- Only `keyframe` and `project` have a config file. The other modules get one when next changed
  (`composition`'s defaults, written twice, go with its own).
- **Stage 3:** choosing the shared preset (`sharedPreset`) is quadratic: 93 ms with 5,000 keys selected.
  In a timeline near 140 px, a maximized panel cuts the strip and dragging the divider can store a
  height of 75.
- **Stage 3, from trying it in the app:** at the least timeline height (141 px, with the composition
  tabs) the strip loses 12 px and its names. In a window too narrow for its buttons the toolbar scrolls
  only with Shift + wheel, and nothing says so. **Ease in** on the strip and **Ease into key** on the
  toolbar ease opposite ends. At the default height one row of keys is in view. Summary diamonds past
  the clip's end aren't dimmed, while the rows' are.
- **Stage 3:** **Smooth** beside **Ease** reads alike: look at the names together with **Ease in** and
  **Ease into key**.
- **Stage 3:** **Add key** uses the first row when no row's name was pressed, though a key of another row
  is selected, and nothing says so: it should follow the selected key's row.
- **Stage 3:** **Smooth** looks the same on and off (no pressed state).
- **Stage 3:** maximized at 1366 px, **Restore tracks** partly covers **Motion path**.
- **Stage 4:** the graph keeps its own handle code until then. `setEase` keeps `smooth` on a corner
  while `easeKeys` drops it (they need one shared check), and a smooth key beside a replaced hold can
  lose `smooth` although its handles are in line (rare).
- **Stage 4:** in Curves, pressing a row's name to highlight it can also hide its curve.
- **Stage 4:** where two curves cross at a key, a drag takes the other row's key although one is selected.
- **Stage 3, from an editor's test:** on the Sound page a track's volume row has no **After the last key**
  (Hold, Loop, Ping-pong), which the Edit page's rows have. Pasted keys aren't selected.
- **No stage, from the same test, missing in the timeline:** selected clips don't move together, no key
  steps one frame (the arrow keys scroll the timeline, past the end too), no **fill the frame**, no
  values to edit with several clips selected, and a press near the playhead's head doesn't move it.
- **No stage, older, found on the way:** `speed.set` with the values a clip already has leaves an empty undo step,
  and removing the last `follow.progress` key of a clip that follows no path leaves an empty `follow`.
- **No stage:** two failures still show twice, in the shell's words and in `sound`'s fuller ones: a fader
  pass that wasn't written, and Match target when its command is refused.
- **No stage:** the message for a failed call reads badly for five tools without a `label`:
  `automask_status`, `automask_look`, `tint_scopes`, `export_capabilities` and `subtitle_to_srt`.

## Tests

By rule 3, only the document's integrity and the kernel of playback:

- **Curves:** every kind runs 0 to 1; a curve that goes back in time is refused; a split bezier, `value` and `curve` match the original at 50 points
  within 0.0001 of the change; mirrored twice is the original.
- **Reading:** `mix` by shape, `bounded`, `offset` on both sides, `wrap`; a point's own track wins over
  the shape; an old project's per-point mask gives the same values as before.
- **Writing:** adding a key keeps the motion; `write` changes nothing when one edit fails; `afterWrite`
  runs from `element.setProps`; a volume line's last key removes the line.
- **Export:** a `value` curve between equal speed keys gives several tempo steps; `keyMoments` lists the
  jumps of `steps`.
- **Commands:** `easeKeys` on first, middle and last keys, and next to a hold; mask insert and remove keep
  every keyed shape.
- **File:** a version 8 round trip; a broken track is dropped and the rest opens.

Existing tests are changed where names change. Those of the removed sound commands become tests of the
line owners.

At the end of each stage, tests that only prove trivial code are removed, and one fresh agent that knows
nothing of the work tries the stage's flow in the app, then reviews the structure for repeated code and
loose constants.

**By hand, in the app:** play and export one project made before this change and compare frames and
sound; draw volume and record a Touch and a Latch pass; drag keys on a ramped clip; undo each step once.

## File tree

`+` new, `~` changed, `-` removed, `>` moved. The number is the stage.

```
CLAUDE.md                                  ~ 1    rule 13 (points), the module tree
docs/modules.md                            ~ 1 5  tiers table, points table
docs/architecture.md                       ~ 1    where keys are written
docs/motion-graphics.md                    ~ 1-5  percentages, as each stage lands
CHANGELOG.md, CHANGELOG.es.md              ~ 1-5
src/app/bootstrap.ts                       ~ 1    lists animationModule

src/modules/project/                              the data and the maths
  project.types.ts                         ~ 1    KeyValue, KeyEase, EasePart, KeyLoop, KeyTrack
  index.ts, README.md                      ~ 1
  logic/
    ease/                                  + 1    one file per kind of curve
      ease.types.ts                        + 1    EaseKind, SegmentHandles
      ease.constants.ts                    + 1
      kinds.ts                             + 1    the EASE_KINDS table
      plain.ts, bezier.ts, value.ts, named.ts,
        spring.ts, steps.ts, curve.ts      + 1    linear and hold are in plain.ts
      cubic.ts                             + 1    solving and cutting a bezier that goes forward in time
    ease.ts, ease.test.ts                  ~ 1 5  easeProgress, splitEase, mirrorEase over the table (1); Spring and Steps presets (5)
    handles.ts                             + 1    segmentHandles, easeOfHandles
    blend.ts                               + 1    the BLENDS table
    loops.ts                               + 1    the LOOPS table
    plan.ts                                + 1    the tree of tracks and its cache
    key.paths.ts                           + 1    KEY_PATHS, isUnder
    animate.ts, animate.test.ts            ~ 1    trackValue, keyMoments, isStill, clipShownAt; animatedClip on the plan
    content.ts                             ~ 1    keyTimeAt, keyTolerance
    keys.ts, keys.test.ts                  ~ 1    writeKey, writeSpan, scaleTrack, setAnimation, bends
    keys.schema.ts                         ~ 1    built from EASE_KINDS; keyTrackSchema
    bezier.ts                              ~ 1    splitCubic, out of insertPoint
    ramp.ts, sound.ts                      ~ 1    KEY_PATHS.speed; LEVEL_SAMPLING
    mask.ts                                ~ 1    isShapeTrack; scaleMasks: shape tracks, scaleTrack
    follow.ts                              ~ 1    setAnimation, clipShownAt, KEY_PATHS
    fields.ts, grade.ts, grade.validate.ts ~ 1    isPlainObject from core

src/modules/animation/                     + 1    NEW core module
  index.ts                                 + 1    public API, TSDoc on every export
  animation.ref.ts                         + 1
  animation.module.ts                      + 1    wiring only
  animation.types.ts                       + 1    KeyOwnerKind, KeyOwner, KeyField, KeyTarget, KeyEdit, KeyRef, AnimationApi
  animation.points.ts                      + 1    keyTargets, keyOwners
  animation.registry.ts                    + 1    owners, fields and their cache
  animation.clip.ts                        + 1    the owner kind "clip"
  animation.write.ts                       + 1    write: check, conform, store, statics, afterWrite
  animation.write.test.ts                  + 1
  animation.guards.ts                      + 1    requireOwner, requireField, requireKey, the VALUE_CHECKS table
  animation.edit.ts                        + 1    editKeys
  logic/define.ts                          + 1    defineKeyTarget, defineKeyOwner
  logic/field.ts                           + 1    the keyField factories
  logic/track.ts                           + 1    keyAt, emptyTrack
  README.md                                + 1

src/modules/element/
  element.keys.ts                          + 1    its keyTargets entry (from keyframe.fields.ts)
  element.module.ts                        ~ 1    requires animation, contributes element.keys
  element.commands.ts                      ~ 1    setProps and resetProps write through animation
  element.commands.test.ts                 ~ 1    afterWrite runs from setProps
  element.types.ts                         ~ 1    PropUi.wrap; KeyableField label, section, display
  element.mcp.ts                           ~ 5    element_describe: gradients can be keyed
  index.ts, README.md                      ~ 1 5
  logic/
    keyable.ts                             ~ 1 5  full names, section, display (1); gradients (5)
    display.ts                             > 1    from inspector/logic/display.ts
    gradient.ts                            ~ 5    matchStops, for conform; GRADIENT_STOPS
    values.ts                              ~ 1    isPlainObject goes to core

src/modules/keyframe/
  index.ts, README.md                      ~ 1-5
  keyframe.module.ts                       ~ 1 2 5  requires animation; F9 keys, Shift+J/K; easePresets, the saved store
  keyframe.types.ts                        ~ 1-5  fields and targets leave; split into the files below
  keyframe.graph.types.ts                  + 1    the graph's types, out of keyframe.types.ts (398 lines)
  keyframe.points.ts                       ~ 1 5  keyTargets leaves (1); easePresets, defineEasePreset (5)
  keyframe.constants.ts                    + 1    behavior numbers
  keyframe.actions.ts                      + 2    the KEY_ACTIONS list
  keyframe.fields.ts                       - 1    to animation and element
  keyframe.write.ts                        - 1    to animation.write.ts
  keyframe.guards.ts                       ~ 1    keeps the Zod inputs
  keyframe.edit.commands.ts                ~ 1    ownerId, keyAt, editKeys
  keyframe.span.command.ts                 ~ 1    spans, the ids it wrote
  keyframe.ease.commands.ts                ~ 1 2 5  setLoop (1); easeKeys (2); preset ids of every source (5)
  keyframe.scale.command.ts                + 1    scaleKeys, out of the file above
  keyframe.clipboard.commands.ts           ~ 1 3  ownerId (1); path, duplicate (3)
  keyframe.commands.ts                     ~ 1-3
  keyframe.commands.test.ts                ~ 1-3
  keyframe.mcp.ts                          ~ 1-5
  keyframe.view.store.ts                   ~ 1 4  ownerId; graph view and value zoom
  keyframe.view.commands.ts                ~ 3    jump to the previous or next key
  keyframe.curves.store.ts                 + 5    the user's saved curves
  keyframe.curves.ts                       + 5    built-in, addon and saved curves as one list
  keyframe.layout.ts                       ~ 3 4
  logic/
    segments.ts                            + 2    what the strip and easeKeys act on
    sides.ts                               + 2    the handle of one side of a key
    format.ts                              + 1    a value as text, by the field's display
    add.ts                                 + 3    the Add menu's sections
    views.ts                               + 4    the GRAPH_VIEWS table: value and speed
    progress.ts                            + 4    a color, gradient or shape track as progress
    axis.ts                                + 4    round steps for the value axis
    graph.ts                               ~ 1 4  ownerId; value zoom
    handles.ts                             ~ 1 4  ownerId, project's handles; every curve
    motion.ts, moves.ts, picking.ts,
      range.ts, scope.ts, snap.ts,
      stretch.ts                           ~ 1    owners instead of clips
  ui/
    KeyPanel.tsx                           ~ 1 3
    PanelToolbar.tsx                       ~ 2 3 4  the ease buttons, jumps, Value / Speed, Fit values
    ClipGroup.tsx                          > 1    to OwnerGroup.tsx; + Add (3)
    AddFieldButton.tsx                     + 3
    PropertyRow.tsx                        ~ 1 3  names and format (1); value cell (3)
    ValueCell.tsx                          + 3    a value edited in place, by kind
    KeyEditor.tsx                          + 3    the popover: time, value, curve
    EaseFields.tsx                         + 3    a curve's numbers, from its kind's params
    KeyBand.tsx                            ~ 1 2  owners (1); segments (2)
    KeyDiamond.tsx                         ~ 2    two halves
    KeyControls.tsx                        ~ 1
    KeyAction.tsx, ClipBadge.tsx           ~ 1
    PresetStrip.tsx                        ~ 2 5  segments (2); addon and saved curves (5)
    SaveCurve.tsx                          + 5    name and save; rename, delete
    EaseThumb.tsx                          ~ 5    draws the new kinds
    CurveGraph.tsx                         ~ 1 4
    curve.draw.ts                          ~ 1 4  axis, all handles
    curve.zoom.hook.ts                     + 4    Alt+wheel, middle-button pan
    CurveReadout.tsx                       + 4    time and value while dragging, in the DOM
    curve.gesture.ts, handle.gesture.ts    ~ 1 4  on startDrag (1); report to the readout (4)
    box.gesture.ts, motion.gesture.ts,
      stretch.gesture.ts                   ~ 1    on startDrag
    curve.pointer.hook.ts                  ~ 1 4
    key.gesture.ts                         ~ 1 3  on startDrag (1); Alt duplicates (3)
    key.menu.hook.ts                       ~ 1 3  Before / After; paste here, cut, duplicate
    panel.actions.hook.ts                  ~ 1-3  runs KEY_ACTIONS; core's report
    panel.keys.hook.ts                     ~ 1 3  the pointer half; the keyboard leaves
    panel.shortcuts.hook.ts                + 3    the keyboard of the focused panel
    panel.rows.hook.ts                     ~ 1 3  owners (1); clips without keys (3)
    MotionPath.tsx, snap.hook.ts,
      StretchBracket.tsx                   ~ 1

src/modules/sound/
  sound.lines.ts                           + 1    lineOwner, and the owners sound.track and sound.master
  sound.module.ts                          ~ 1    contributes keyOwners
  sound.line.commands.ts                   - 1
  sound.clipline.commands.ts               - 1
  sound.line.commands.test.ts              > 1    to sound.lines.test.ts, on the keyframe commands
  sound.line.types.ts                      ~ 1    LineOwner goes
  sound.mcp.ts                             ~ 1    six tools go
  sound.automation.ts                      ~ 1    keyframe.writeSpan
  sound.tools.commands.ts, its test        ~ 1    ownerId
  logic/automation.ts, trackline.ts,
    clipline.ts, level.ts                  ~ 1    bends, KEY_PATHS, LEVEL_SAMPLING
  sound.loudness.ts                        ~ 1    KEY_PATHS
  ui/lanes/TrackLineLane.tsx, ClipLineKeys.tsx,
    ClipVolumeLine.tsx, trackline.stroke.ts ~ 1
  README.md                                ~ 1

src/modules/mask/
  mask.keys.ts                             ~ 1    the Shape field, sections, display
  mask.commands.ts                         ~ 1    animation.write, setAnimation
  mask.points.commands.ts                  ~ 1    the shape track
  mask.commands.test.ts                    ~ 1
  mask.module.ts, README.md                ~ 1
  logic/keys.ts                            ~ 1    reading and writing the shape track
  ui/MaskFields.tsx, ui/MaskPathPoints.tsx ~ 1    the Path diamond keys the shape; animate one point
src/modules/automask/
  automask.path.commands.ts, README.md     ~ 1    one shape track
  ui/picking.keys.hook.ts                  ~ 1    core's isTyping

src/modules/audio/
  audio.keys.ts, audio.module.ts           ~ 1    from animation; section, display, firstEase
  audio.commands.ts                        ~ 1    setAnimation
  ui/sound.edit.hook.ts                    ~ 1    ownerId, KEY_PATHS, clipShownAt
  ui/AudioSections.tsx, ui/GainBadge.tsx   ~ 1    KEY_PATHS
  README.md                                ~ 1
src/modules/speed/
  speed.keys.ts, speed.module.ts           ~ 1    from animation; section, display, firstEase
  logic/retime.ts                          ~ 1    setAnimation
  ui/speed.edit.hook.ts                    ~ 1    ownerId
  ui/TimecodeField.tsx                     ~ 3    built on @/ui's TypedField
  logic/timecode.ts                        ~ 3    parseTimecode goes to core
  speed.commands.test.ts, README.md        ~ 1
src/modules/tint/
  tint.keys.ts, tint.module.ts             ~ 1    from animation; section, display
  tint.key.patch.ts                        ~ 1    ownerId, clipShownAt
  tint.guards.ts, logic/versions.ts        ~ 1    setAnimation
  tint.commands.test.ts, README.md         ~ 1
src/modules/path/
  path.follow.commands.ts                  ~ 1 2  ownerId (1); passes linear (2)
  README.md                                ~ 1
src/modules/transform/
  transform.group.ts                       ~ 1    rotation wraps at 360
  transform.commands.ts                    ~ 1    setAnimation; flip through scaleTrack, so value curves flip too
src/modules/composition/
  logic/resize.ts                          ~ 1    scaleTrack
src/modules/inspector/
  logic/display.ts                         > 1    to element
  ui/controls/NumberControl.tsx,
    SliderControl.tsx, controls.range.ts   ~ 1    import it from element
  ui/clip.values.hook.ts,
    ui/props.live.hook.ts                  ~ 1    clipShownAt
  logic/live.ts                            ~ 1    isPlainObject from core
  README.md                                ~ 1
src/modules/subtitle/
  logic/overrides.ts                       ~ 1    isPlainObject from core
src/modules/workspace/
  logic/format.ts                          ~ 1    version 8, broken tracks dropped, setAnimation
  logic/format.test.ts                     ~ 1    round trip
  README.md                                ~ 1

src/core/
  math/math.ts                             + 1    clamp, clamp01, lerp, roundTo
  objects/objects.ts                       + 1    isPlainObject
  shell/shell.typing.ts                    + 1    isTyping
  time/time.ts                             ~ 3    parseTimecode, next to formatTimecode
  index.ts, README.md                      ~ 1 3
src/app/app.keybindings.ts                 ~ 1    core's isTyping
src/ui/lib/drag.ts                         + 1    startDrag, DRAG_PX
src/ui/kit/TypedField.tsx                  + 3    a value typed over, checked by its owner
src/ui/index.ts, src/ui/README.md          ~ 1 3
src/modules/export/
  logic/mixdown.ts                         ~ 1    steady() uses isStill; KEY_PATHS
  logic/envelope.ts                        ~ 1    LEVEL_SAMPLING
  README.md                                ~ 1
src/modules/preview/
  logic/line.ts                            ~ 1    LEVEL_SAMPLING
```

**Why export changes:** `steady()` takes two equal speed keys as one constant speed. A `value` curve can
move between equal keys, so the exported sound would drift from the picture. `isStill(track, i)` in
`project` answers it for every curve: a hold, or equal keys with no `value` curve between them.

**Not touched:** the preview engine and everything in `src-tauri`. They read values through `animatedClip`,
`trackValue` and `keyMoments`, whose names stay.

## Left to the builder

- Exact pixel sizes, icons and the look of the diamond halves, within the UI rules (33 to 36).
- How the plan's tree is typed, as long as it meets the speed targets.
- The wording of messages and tool descriptions, in the style of the ones there.
- Splitting a file further when it passes 200 lines.

## Calls made here, open to change

1. Easing amount 0.42, so F9 matches the preset Ease (After Effects uses 0.33).
2. Shift+J and Shift+K for the previous and next key.
3. The six `sound_*_line` tools go, instead of staying as second names.
4. A mask shows one Shape row. A point's own rows show only once it is animated on its own.
5. Volume, pan and speed keep starting linear.
6. A strong curve that was split can have a handle drawn past the next key until it is dragged.
