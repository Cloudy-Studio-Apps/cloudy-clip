# In, Out and Loop: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** one click makes a clip enter, leave or keep moving, with moves, masks and effects, and a move can be turned into keyframes.

**Architecture:** a clip stores up to three parts (`in`, `out`, `loop`) in `clip.motion`. A part is a block of plain data tied to the clip's edges: which preset, how long, its curve, its options, and the small list of values it moves (`channels`). `project` plays the channels with no registry, inside the one function that says where a clip is. Masks and effects are drawn by the preset's `mix`, the same function type transitions use, on the clip's own box. A new feature module `motion` owns the presets point, the commands, the Animation tab and the marks on the timeline.

**Tech stack:** TypeScript strict, React 19, Zustand, Immer, Zod, Canvas 2D and the preview's GPU runner. No new dependency.

**Spec:** this file ("Decisions") and the approved prototype (`In Out Loop prototype v4.html`, the "Story" look, given to the owner). The stage is step 1 of `docs/motion-graphics.md`.

## Global constraints

- `CLAUDE.md` is binding. Above all: public entry points only; types in `.types.ts`; files around 200 lines; TSDoc; every change is a command; commands validate before writing; no React state per frame.
- **No loose constants.** Every number, default and name of this feature is in `motion.config.ts` (`motionConfig`) or, for what `project` needs, `projectConfig.motion`.
- **No repetition.** One entry per preset; In and Out share it. A behavior that differs by part or by kind is an entry in a table, never an `if` chain.
- **The app's own look, not the prototype's boxes.** The prototype shows what is there and what it does; how it looks comes from the inspector. The tab's sections are `InspectorSection` (title with its chevron, dashed line, reset at the end), its fields `FieldRow` with the inspector's controls (label at the left, value and reset at the right), its choices the kit's. No bordered boxes, no accordion, slider or switch of our own. Only the clip's pictures, the direction arrows, the nine dots and the curves are drawn here, and the curves are the `keyframe` module's.
- No support for older data: projects without `motion` open as they are, and nothing is converted.
- Tests only for the document (what a split, a freeze, a save and a convert keep) and for bugs nothing else would catch. The rest is deleted before the end.
- Commits on `master`, one or more per task, by explicit path, no attribution lines, never pushed.
- Done: `pnpm typecheck`, `pnpm lint` and `pnpm test` pass; READMEs change with the code; `pnpm docs:tree` after adding files.
- The app is only opened with the owner's yes.

## Decisions

**Data** (`project.types.ts`)

```ts
type MotionPart = "in" | "out" | "loop";
type MotionField = "x" | "y" | "scale" | "rotation" | "opacity";

/** One value a part moves. x and y are shares of the frame, rotation degrees, scale and opacity factors. */
interface EdgeChannel {
  field: MotionField;
  away: number;
  by?: number;
}
interface LoopChannel {
  field: MotionField;
  points: { at: number; value: number; ease?: KeyEase }[];
}

interface MotionBlock<C> {
  preset: string;
  /** In and Out: how long it takes. Loop: one turn. Timeline time. */
  duration: Micros;
  /** In: waits before it starts. Out: ends this long before the clip does. Loop: how late its turns run, from 0 to one turn; a split moves it so the right half goes on where it was. */
  delay: Micros;
  options: Record<string, unknown>;
  /** The preset's own values and what "Add to it" mixes in. */
  channels: C[];
  /** What "Add to it" mixes in, kept so the channels can be written again: size a factor, turn in degrees. */
  add?: { fade?: true; size?: number; turn?: number };
  /** Blur mixed in at the far end, 0..1. Missing means none. */
  blur?: number;
  /** The point that stays in place while it grows or turns, as shares of the picture from its center (-0.5..0.5). Missing means the center. */
  origin?: { x: number; y: number };
}
interface ClipMotion {
  in?: MotionBlock<EdgeChannel> & { ease: KeyEase };
  out?: MotionBlock<EdgeChannel> & { ease: KeyEase };
  /** Time cut off before the clip's start and after its end by a split inside In or Out. */
  cut?: { before: Micros; after: Micros };
  loop?: MotionBlock<LoopChannel> & {
    /** Stillness between turns. */
    rest?: Micros;
    /** How many turns, then it stands still. Missing means always. */
    times?: number;
  };
}
// Clip gains: motion?: ClipMotion
```

- **`channels` are stored, not looked up.** The command writes them from the preset and its options, as a subtitle cue stores its style's values. So `project` can play a clip alone, an agent reads the whole movement in `project_get_state`, and a project whose addon is missing still moves.
- **`away` is the value far from rest;** at rest a channel adds nothing. In goes from `away` to rest, Out from rest to `away`: one definition for both. `by` is the share of the progress at which the channel is already at rest (opacity in Pop: `0.25`). A curve that swings past the end carries `x`, `y`, `scale` and `rotation` past it; opacity stays in 0..1 and scale never goes under 0.
- **They add to the clip:** `x`, `y`, `rotation` are added, `scale` and `opacity` multiplied, after its keys and its path. Nothing of the clip's own values changes.
- **Before In starts (`delay`) and after Out ends, the clip isn't drawn.**
- **Too short a clip:** when In and Out (with their delays) don't fit, both shrink in proportion. Worked out when read, never stored.
- **A transition wins.** On an edge with a junction, that part doesn't play: the transition already brings the clip in or takes it out. The block stays, its mark is dimmed and the tab says why.
- **A cut never changes the picture.** The left half keeps In, the right one Out, both keep Loop, whose turns go on where they were. A cut inside In or Out (its wait included) leaves that part on both halves, each playing its piece: `motion.cut` (`{ before, after }`) says how much time was cut off on each side, and the part plays on the clip plus that time. The lengths are first written as they really play, when the two had shrunk to fit. **Freeze frame** is such a cut with a still piece between, without motion, that shows the picture as it was. A new preset on a side forgets that side's cut; joining cues keeps the outer sides. **Copy, duplicate, placing in another composition:** it comes along. **Speed, trim:** durations are timeline time and don't change.
- **Only clips on video tracks** whose element supports `transform` and `composite`.
- **Curves** are stored as shapes, as in a key. Choosing one uses the `keyframe` module's list, so built-in, addon and saved curves are all there.
- **Presets** are items of a point, `motionPresets`, made with `defineMotionPreset`:

```ts
interface MotionPresetDefinition {
  id: string;
  name: string;
  /** The filter it is under: "move" | "mask" | "effect", or an addon's own. */
  category: string;
  parts: readonly MotionPart[];
  properties: PropertyTree;
  defaults(format: ProjectFormat): Record<string, unknown>;
  /** Length of an In or Out, or of one turn. */
  duration: Micros;
  ease?: { in: KeyEase; out: KeyEase };
  edge?(options: Record<string, unknown>): EdgeChannel[];
  loop?(options: Record<string, unknown>): LoopChannel[];
  /** Redraws the picture: a mask or an effect. Progress is 0 gone, 1 there; in a loop, the share of the turn. */
  mix?: MixFn;
  /** Room around the clip's box the mix draws in, as a share of it. */
  reach?: number;
}
```

An entry can have channels, a `mix`, or both.

- **Transitions as In and Out.** A transition preset that says `alone: { reach? }` is also listed as a motion preset: In mixes nothing into the clip, Out the clip into nothing. Its options, name and thumbnail are its own. Marked now: `dissolve` (Blocks), `wipe`, `clock`, `iris-open`, `split`, `pixelate`, `ripple`, `glitch`. Not marked: those that paint their own color or light over the whole frame (`fade`, `glare`, `blink`, `light-leak`) and those a move already does (`push`, `slide`, `zoom`, `spin`). A transition's own `ease` option is hidden here, since the block has a curve; the mix gets eased progress and `ease: "linear"`.
- **A mask crosses the clip, not the frame:** the mix runs on canvases the size of the clip's box as it lands (its bounds when turned), plus `reach`.
- **Convert to keyframes** works for parts with channels and no `mix` or `blur`, one part at a time. With an `origin` off the center, or a `times` or `rest` on a Loop, the keys are written so the picture is the same (x and y keys for the first, keys turn by turn for the others). On a field without keys it writes exact keys (the part's curve, cut at `by`; a repeating track for Loop). On a field that already has keys it writes the joined motion with `writeSpan`, thinned by `simplify`. The part is then removed, all in one undo step. After that nothing follows the clip's end.
- **Keyframes already there.** Choosing an animation never changes keys: both movements add up. The app still asks first when a picked clip has keys on position, scale, rotation or opacity in the stretch the part plays in (In: its wait and length from the start; Out: the same from the end; Loop: the whole clip), and names the fields: **Cancel**, **Replace keyframes** (deletes the keys of those fields in that stretch, the value after or before it staying as it was) or **Keep both**. It asks when a part is added, also by "Leave the same way", not when one preset is swapped for another or a setting changes. While both move the clip, the panel says so.
- **Convert** asks when it will rewrite keys that are there (**Cancel** or **Convert**); without any it doesn't, since the hint under the button already says it can't be turned back but with Ctrl+Z.
- **Agents aren't asked:** `motion.set` takes `keys: "keep" | "replace"` (keep by default), and `motion.set` and `motion.convert` return `overlaps`, the fields by clip that had keys there.
- **"Add to it"** mixes Fade, Size, Turn and Blur into any In or Out. Fade, Size and Turn are channels joined to the preset's own on the same field; Blur is drawn after the preset's `mix`.
- **`origin`** belongs to the clip's box, so it is applied in `clipPlacement` (which knows the picture's size), next to the clip's own pivot, which isn't touched.
- **One after another** writes only `delay` on each picked clip's part: order × gap, by an order table (forward, backward, from the middle, random). Forward is by start, then by track from the top.
- **Canvas:** the box is where the picture is drawn. A move, scale or turn while a part plays changes the clip's resting place by the same amount: what motion adds is taken off, as the path's shift is today. A clip drawn at scale 0 has no box.

**Left out:** words and letters (their own plan; they will play the same presets on each piece), presets saved by the user, sound that fades with In and Out, motion on a caption's words, turning masks into mask keys, motion blur.

## Presets

| Category | In and Out                                                     | Loop                                   |
| -------- | -------------------------------------------------------------- | -------------------------------------- |
| Moves    | Fade, Slide, Rise, Pop, Spring, Zoom, Drop, Spin               | Pulse, Float, Sway, Turn, Shake, Blink |
| Masks    | Wipe, Circle, Clock, Split, Blocks (from transitions)          |                                        |
| Effects  | Glitch, Pixelate, Ripple (from transitions), Blur, Flash (new) | Glitch                                 |

Options: Slide and Rise `direction` (eight ways) and `distance`, Drop `distance`; Zoom, Spin and the loops `amount`; Glitch, Blur and Flash `amount`; the masks `softness` where their transition has it; the rest from their transition. Values start from the prototype's `MOVES` and `LOOPS`, with px turned into shares of the frame.

## Reuse

| What we need                       | What there is                                                                            | How                                                             |
| ---------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Where a clip is at a time          | `followedClip` (`project/logic/follow.ts`), read by preview, export, canvas tools, Tint  | `placedClip` wraps it; its placement callers move to it         |
| Curves and cutting them            | `easeProgress`, `splitEase`, `KeyEase`                                                   | `splitEase` gets exported from `project`; the rest as they are  |
| Masks and effects                  | the transitions' `mix` functions, `MixFn`, `MixEnv`, `createMixGpuHost`, `MixCanvases`   | `alone` on a preset; one env maker shared with `drawTrack`      |
| Tiles with a moving preview        | `usePresetThumbnail`, `PresetThumbnail` (`transition/ui`)                                | the canvas and its hover loop move to `@/ui`; both modules draw |
| Options of a preset in the panel   | `TransitionOptionsControl`, `optionFields`, `optionsPatch`                               | generalized to `OptionFields` in `inspector`, used by both      |
| Sections and rows of the tab       | `InspectorSection`, `FieldRow`, `propertyControls` (`inspector`), `FoldSection` (`@/ui`) | as they are                                                     |
| The question before adding         | `Dialog` (`@/ui`)                                                                        | as it is                                                        |
| Picking a curve                    | `CurveTiles`, `useCurves` (`keyframe/ui`)                                                | exported as a picker that takes a value and a callback          |
| Dragging a length on a clip        | `startFadeGesture`, `handleBoxes` (`audio`)                                              | moved to `timeline` as an edge drag, used by both               |
| Joining motion with existing keys  | `writeSpan`, `simplify` (`project`), `animation.write`                                   | as they are                                                     |
| Taking off what is added on canvas | `shiftOf`, `VisibleLayer.shift` (`transform`)                                            | widened to scale                                                |

## File tree

```
src/modules/motion/                 + the feature (its README, index, ref, module, types, points, config, mcp)
  motion.commands.ts                + motion.set, motion.stagger
  motion.convert.command.ts         + motion.convert
  motion.presets.ts                 + the list: own presets, then transitions that work alone
  presets/moves.ts                  + the eight In and Out moves
  presets/loops.ts                  + the loops
  presets/effects.ts                + Blur, Flash
  logic/block.ts                    + a preset and its options into the block stored on a clip
  logic/order.ts                    + the order table of One after another
  logic/convert.ts                  + a block into key tracks
  logic/overlap.ts                  + the keys that are in a part's stretch
  motion.commands.test.ts           + what the document keeps
  ui/                               + MotionTab, StoryCards, PresetGrid, PresetPicture, BlockSettings, DirectionPad,
                                      StaggerBox, ConvertButton, KeysCard, KeysQuestion, MotionMarks, MotionTrail, picture.hook, motion.play.hook
src/modules/project/
  project.types.ts                  ~ ClipMotion and its parts
  project.config.ts                 ~ motion: limits
  project.geometry.ts               ~ clipPlacement takes the point motion grows from
  logic/clip.motion.ts              + spans, channels at a time, placedClip, the parts of a split
  logic/clip.motion.schema.ts       + the Zod schema, shared by the commands and the file
  logic/clip.motion.test.ts         +
  index.ts, README.md               ~
src/modules/preview/
  preview.points.ts, preview.types.ts ~ clipMixes: what redraws a clip's layer at a time
  engine/engine.clipmix.ts          + runs a mix on the clip's box
  engine/engine.mix.ts              ~ the env maker comes out of drawTrack
  engine/engine.html.ts, logic/frame.ts ~ placedClip; the mix between masks and landing
src/modules/transition/             ~ alone on presets, exports, thumbnail and options moved out
src/modules/inspector/              ~ OptionFields; the Animation tab's id
src/modules/keyframe/               ~ the curve picker's export
src/modules/timeline/               ~ split keeps the parts; the edge drag
src/modules/audio/                  ~ fades use the shared edge drag
src/modules/speed/speed.commands.ts ~ Freeze frame
src/modules/transform/              ~ what is added includes scale
src/modules/tint/tint.pick.ts, src/modules/text/ui/TextEditor.tsx ~ placedClip
src/modules/workspace/              ~ file version 10, the schema
src/ui/                             ~ PreviewTile: a canvas that plays while hovered
src/app/bootstrap.ts                ~
CHANGELOG.md, CHANGELOG.es.md, docs/motion-graphics.md ~
```

## Review focus

1. **A clip with a transition on one side and In or Out on the same side:** only the transition plays; removing it brings the block back.
2. **A cut inside In or inside the wait:** the halves keep their part, and nothing outside the cut clip changes.
3. **Dragging, scaling or turning a clip on the canvas in the middle of In:** when the part ends the clip rests where the drag meant, with no jump.
4. **Keyframes that are there:** nothing is deleted or rewritten without the person having chosen it, and Cancel changes nothing.
5. **Undo:** a preset, a slider drag, One after another and Convert are one step each, and give back the same document.
6. **Export equals preview** for a mask and an effect, on turned, tiny and off-frame clips, and without a graphics card (the plainer look in the preview with one notice, a failed export that says why).

---

### Task 1: A clip's motion in the document

**Files:** `project.types.ts`, `project.config.ts`, `logic/clip.motion.ts`, `logic/clip.motion.schema.ts`, their test, `index.ts`, README; `workspace/logic/format.ts`, `format.versions.ts`, `workspace.config.ts`; `timeline.split.commands.ts`; `speed.commands.ts`.

**Produces**

```ts
/** When each part plays, in time from the clip's start, already shrunk to fit. */
motionSpans(clip: Clip): { in?: MotionSpan; out?: MotionSpan };   // { from, to }
/** What motion adds at a time; `hidden` before In and after Out; undefined when nothing. */
motionAt(state: ProjectState, clip: Clip, time: Micros): MotionPose | undefined;
/** The clip as its picture is placed: keys, live values, path, then motion. */
placedClip(state: ProjectState, clip: Clip, time: Micros, live?: PlacedLive): Clip;
/** The motion each half of a split keeps. */
splitMotion(motion: ClipMotion, offset: Micros): { left?: ClipMotion; right?: ClipMotion };
clipMotionSchema: z.ZodType<ClipMotion>;
```

- [ ] Write the failing tests: an In with `away` −1 on `x` starts one frame width to the left and adds nothing at its end; Overshoot passes rest, opacity doesn't pass 1; `by: 0.25` is at rest at a quarter of the progress; In and Out longer than the clip shrink in proportion; an edge with a junction plays nothing and the other edge plays; a clip without motion comes back as the same object.
- [ ] Write the failing tests of the document: a split gives In to the left, Out to the right and a Loop that goes on without a jump (`placedClip` equal on both sides of the cut); Freeze frame in the middle of In shows the same placement and has no `motion`; a project with motion saves as version 10 and reopens equal, and one without keeps its version.
- [ ] Implement. `PlacedLive` carries `transform`, `follow`, `composite` and `motion`. The junction lookup runs only for clips with an In or an Out.
- [ ] Full check. Commit `feat(project): a clip can carry how it enters, leaves and loops`.

### Task 2: Everything that places a picture uses it

**Files:** `preview/logic/frame.ts`, `engine.html.ts`; `transform/logic/layers.ts`, its types and gesture commit; `tint.pick.ts`; `TextEditor.tsx`; READMEs.

- [ ] Replace `followedClip` by `placedClip` where a picture is placed or hit. `path` keeps `followedClip`: it edits the offset from the path, not the picture. List every remaining caller in the report with its reason.
- [ ] A hidden clip isn't drawn, has no box and can't be hit, and its media is still kept ready.
- [ ] Widen what a canvas drag takes off to `scale` (a factor). Failing test first: a move, a scale and a turn committed in the middle of an In with all of them leave the resting transform changed by exactly the drag.
- [ ] Measure 200 clips with no motion before and after with a throwaway script: no slower than noise. Report the numbers.
- [ ] Full check. Commit `feat(preview): clips are drawn where their motion puts them`.

### Task 3: The motion module, with its moves

**Files:** the module without `ui/`, `presets/moves.ts`, `presets/loops.ts`, `logic/block.ts`, `logic/order.ts`, `bootstrap.ts`, README.

**Produces**

| Command          | Tool                  | Input                                                                                                                                           |
| ---------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `motion.set`     | `motion_set`          | `clipIds`, `part`, `preset?` (null removes), `duration?`, `delay?`, `ease?`, `options?`, `add?`, `blur?`, `origin?`, `rest?`, `times?`, `keys?` |
| `motion.stagger` | `motion_stagger`      | `clipIds`, `part`, `gap`, `order`                                                                                                               |
|                  | `motion_list_presets` | `part?`                                                                                                                                         |

- [ ] `motion.set` with a new preset takes its defaults and keeps the block's `delay`; without `preset` it changes the block that is there (`motion.no_part` when none). Failures change nothing: `motion.clip_not_found`, `motion.unsupported`, `motion.unknown_preset`, `motion.wrong_part`, `motion.invalid_options`. Nothing changed, no undo step.
- [ ] One failing test: setting a preset on three clips and staggering them is two undo steps, and undoing both gives back the same document.
- [ ] The presets as two tables, each entry only its data: channels from options, default length and curves. `transition` presets join the list in Task 5.
- [ ] Full check. Commit `feat(motion): In, Out and Loop moves`.

### Task 4: The Animation tab and the marks on the timeline

**Files:** `motion/ui/`; `src/ui` (`PreviewTile`); `inspector` (`OptionFields`); `keyframe` (curve picker); `timeline` (edge drag), `audio` (uses it); `transition` (uses the moved pieces); READMEs.

- [ ] First commit, no change in behavior: move the hover canvas to `@/ui`, the options control to `inspector`, the edge drag to `timeline`. Commit `refactor: preset tiles, option fields and the edge drag are shared`.
- [ ] The tab, as in the prototype: three pictures of the picked clip, **Enters > Stays > Leaves**, each with the name of its preset. Under them, for the one picked, **Change how it enters** opens the filters and the presets' pictures (None first); choosing one closes them and shows its settings: where it comes from as arrows around the clip, in `InspectorSection`s, as Font and the others of the Text tab: **Movement** (direction, distance, strength, the edge of a mask, the point it grows from as nine dots), **Timing** (speed, wait, Feel as pictures of curves, six and then all with addon and saved ones; for a Loop the rest between turns and how many times), **Add to it** (Fade, Size, Turn, Blur as switches, with a slider for each that is on) and **One after another** (delay and orders as pictures, with two or more clips picked). Above them Play it, Reset and Leave the same way (Enter the same way). At the end **Convert to keyframes** across the whole width, with its hint. An empty section isn't shown. Several clips show what they share and "mixed" elsewhere. Sliders draw live through `previewProps` and commit once.
- [ ] **Pictures are still and play only under the pointer or with the focus**, one at a time, and never with reduced motion. Still, a move shows as faded steps toward where it rests, a mask or an effect half way. They are drawn from one small picture of the clip, taken once when the selection or the clip changes, so a video isn't decoded for them. Report what a hover costs per frame.
- [ ] On the canvas, with one clip picked and the tab open, the faded steps of the picked part and a red dot at the far end; dragging the dot sets the direction, one undo step. A `previewOverlays` entry, never in a capture or an export, hidden while playing.
- [ ] Choosing a tile plays that part once and stops where the clip rests (`preview` API `seek`, `play`, `pause`); a press anywhere else in the app stops that.
- [ ] The marks (`clipActions` badge): the wait hatched, In and Out as three small still pictures of the clip, Loop as a wave, and a white line at the end of each to drag its length. A part that a transition replaces is dimmed, with the reason in its tooltip. Nothing is drawn when the clip is too narrow (`motionConfig.marks.minWidth`), and they never cover the trim handles.
- [ ] A part without a block whose stretch has keys shows them instead: the fields with their times and first and last values, **Open the Keyframes panel** (on those rows) and **Choose an animation**. Its card has a diamond.
- [ ] The question before adding a part, with the app's own dialog, focus on the choice that loses nothing, Escape as Cancel. Each answer is one undo step.
- [ ] Everything works from the keyboard and has a name for screen readers.
- [ ] Full check. Commit `feat(motion): the Animation tab and its marks on the timeline`.

### Task 5: Masks and effects

**Files:** `preview.points.ts`, `preview.types.ts`, `engine.clipmix.ts`, `engine.mix.ts`, `engine.html.ts`; `transition` (`alone`, exports); `motion.presets.ts`, `presets/effects.ts`, `motion.module.ts`; READMEs.

**Produces**

```ts
/** Redraws a clip's layer at a time: contributed to `clipMixes`. */
interface ClipMix {
  id: string;
  at(clip: Clip, time: Micros, project: ProjectState): ClipMixFrame | undefined;
}
interface ClipMixFrame {
  mix: MixFn;
  from: "nothing" | "clip";
  progress: number;
  props: Record<string, unknown>;
  seed: string;
  elapsed: number;
  reach: number;
}
```

- [ ] First, a throwaway check of the marked transitions over a transparent picture, 2D and GPU: no dark edges, nothing painted outside the clip, exactly the clip at progress 1 and nothing at 0. One that fails loses its mark, and the report says why.
- [ ] The engine: a clip with a mix is painted on its layer, cut by its masks and matte, copied to a canvas of its box plus `reach`, mixed, put back, and landed with its blend and opacity. Canvases are pooled and only sized when the box changes. The env comes from the maker `drawTrack` uses, so the GPU rules (one notice live, a failed export) are the same.
- [ ] Off-frame parts of the box aren't lost: a clip half outside wipes over its whole width. A box larger than `projectConfig`'s or the canvas's limit is drawn smaller, not cut.
- [ ] Loop Glitch, Blur and Flash. Their numbers in `motionConfig`.
- [ ] Measure a frame with 10 mixed clips at 1080p in the browser harness and report it.
- [ ] Full check. Commit `feat(motion): masks and effects, shared with the transitions`.

### Task 6: Convert to keyframes

**Files:** `logic/convert.ts`, `motion.convert.command.ts`, `motion.mcp.ts`, `ui/ConvertButton.tsx`, README.

- [ ] Failing tests: for every move and loop, with and without keys already on the same field, `placedClip` sampled on every frame is the same before and after converting (x and y within half a pixel, rotation 0.1°, scale and opacity 0.005); one undo gives back the same document. The same for `motion.set` with `keys: "replace"`: only the keys of that stretch and those fields go, and the clip after it is placed as before.
- [ ] `motion.convert` (`motion_convert`): `clipIds`, `part`. Refuses a part with a `mix` (`motion.not_convertible`) and one a transition replaces, changing nothing. Writes through `animation.write`, then removes the part.
- [ ] The button, off with the reason for masks and effects; afterwards the panel's Keyframes view shows the new rows.
- [ ] Full check. Commit `feat(motion): turn a move into keyframes`.

### Task 7: Close

- [ ] Prune the tests, one line each in the report with why it stays.
- [ ] Changelogs in English and Spanish; `docs/motion-graphics.md` (In / Out / Loop, Stagger, Transitions "at the start or end of a single clip", the build order); the architecture's module lists.
- [ ] Ask the owner for their yes to add `motion` and its points to `CLAUDE.md`, and for one test of the app: every preset in and out, a split and a trim, One after another, a clip with a transition, dragging on the canvas during In, a mask and an effect exported.
- [ ] Final review of the whole range on the strongest model; then what is still true here goes to the module's README and this file is deleted.
