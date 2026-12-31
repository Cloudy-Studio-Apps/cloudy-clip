# Text animations, stage 1: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a text enters, leaves or keeps moving by letter, word, line or whole, from ready-made animations that stack.

**Architecture:** the animations are a value of the text element, stored whole on the clip. `text` owns the data, its timing and its drawing, so a text plays by itself. A new feature module, `kinetic`, owns the presets, the commands, the tools and the section in the Animation tab. Two small generic seams are added: an element can say what a split keeps of its values, and drawing knows how long its clip is.

**Tech stack:** TypeScript strict, React 19, Zod, Canvas 2D, `Intl.Segmenter`. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-31-text-animations-design.md`. This plan is its stage 1.

## Global constraints

- `CLAUDE.md` is binding: public entry points only, types in `.types.ts`, files around 200 lines, TSDoc, every change a command that validates before writing, no React state per frame.
- **No loose constants:** `textConfig.animations` for what playing and drawing need, `kineticConfig` for presets and panel.
- **No copies:** see Reuse. A piece needed twice is exported by its owner.
- **A text without animations takes today's drawing path**, line by line.
- No migrations.
- Tests only for the timing, the document (split, undo, open) or a bug nothing else would catch. They are written in Task 7.
- Work on `feat/text-motion`, in `.claude/worktrees/text-motion`. Commit by explicit path, no attribution lines, never push. Never touch the main checkout: another session works there.
- Done: `pnpm typecheck`, `pnpm lint`, `pnpm test`; READMEs change with the code; `pnpm docs:tree` after adding files.
- The app opens only with the owner's yes, one copy at a time across both sessions.

## Order of work

| Wave | Agent       | Tasks | Owns                                                                                                                                                                                                                   |
| ---- | ----------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | Coordinator | 1     | the merge                                                                                                                                                                                                              |
| 1    | Core        | 2     | `core`, `project`, `element`, `timeline`, `preview`, `workspace`, `motion`, the two copies of `seededRandom`; in `text`: `text.types.ts`, `text.config.ts`, `logic/animations.schema.ts`, `.time.ts`, `logic/units.ts` |
| 2    | Text        | 3     | the rest of `text`, `subtitle`                                                                                                                                                                                         |
| 2    | Kinetic     | 4, 5  | `kinetic` (new), `bootstrap.ts`                                                                                                                                                                                        |
| 3    | Kinetic     | 6     | `kinetic/ui`                                                                                                                                                                                                           |
| 4    | Checks      | 7     | tests                                                                                                                                                                                                                  |
| 5    | Close       | 8     | docs, the merge back                                                                                                                                                                                                   |

One owner per file. An agent that needs a change elsewhere stops that part and reports it. Only the coordinator commits and runs `pnpm docs:tree`.

**When to start:** after the 3D session has committed its waves 1 and 2 to `master`. Until then its changes to the engine, `element.types.ts` and `text.draw.ts` are still moving. Task 1 is repeated after each 3D stage.

## Reuse

| Need                                         | Use                                                                                               |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Curves                                       | `easeProgress`, `easeValue`, `presetEase`, `keyEase` of `project`; `pairOf` of `motion`           |
| What a channel gives at a moment             | `edgeValue`, `loopValue` of `project`, made generic in Task 2                                     |
| Drawing at rest                              | `paintLine`, `textLayout`, `paintStyle`, `rgbaColor`                                              |
| Live sliders, one command on release, Escape | `createPropsLive` of `inspector`                                                                  |
| Rows                                         | `FieldRow`, `ResetRow` of `inspector`; `SegmentedControl`, `SelectField`, `SliderField` of `@/ui` |
| Curves to pick                               | `CurvePicker` of `keyframe`; `askedEase`, `presetOrEase` for the command                          |
| Tiles                                        | `usePreviewTile`, `PreviewTile` of `@/ui`; `drawText` itself draws the sample                     |
| Playing it once                              | `MotionApi.playRun` (Task 2), the player `playPart` has now                                       |
| A repeatable random order                    | `seededRandom`, moved to `@/core` from its two copies in Task 2                                   |

## File tree

```text
docs/superpowers/…                              this plan and its spec
docs/motion-graphics.md                         ~ Text rows, build order
docs/modules.md, docs/architecture.md           ~ `kinetic` in the lists
src/app/bootstrap.ts                            ~ lists kineticModule
src/core/math/math.ts, index.ts, README.md         ~ seededRandom
src/modules/transition/logic/noise.ts, preview/logic/random.ts  ~ use the one of core
src/modules/project/
  project.types.ts                              ~ EdgeChannel and LoopChannel take the names of their fields
  logic/clip.motion.ts, clip.motion.schema.ts, index.ts, README.md  ~ edgeValue, loopValue and the shared schema parts
src/modules/element/
  element.types.ts                              ~ ElementDefinition.split; DrawEnv.duration, still; overflow's env
  README.md                                     ~
src/modules/timeline/
  timeline.split.commands.ts                    ~ asks the element what each half keeps
  timeline.types.ts, README.md                  ~
src/modules/preview/
  engine/engine.html.ts (or engine.clips.ts)    ~ passes duration, and env to overflow
  README.md                                     ~
src/modules/workspace/
  workspace.config.ts, logic/format.versions.ts ~ version 11: text animations
  README.md                                     ~
src/modules/motion/
  motion.picture.ts                             ~ draws `still`
  motion.types.ts, motion.module.ts, index.ts, README.md  ~ playRun; exports pairOf and motionConfig
src/modules/text/
  text.types.ts                                 ~ the types of the spec, TextPiece, PiecePose
  text.config.ts                                ~ `animations`: ranges, cursor, limits
  text.element.ts                               ~ the `animations` value, split, overflow
  text.proptype.ts                              + the `text-animations` prop type
  text.module.ts                                ~ contributes it
  text.draw.ts                                  ~ rest path; hands over to text.draw.pieces.ts
  text.draw.pieces.ts                           + draws a text while pieces move
  index.ts, README.md                           ~
  logic/animations.schema.ts                    + the schema, and `playable`
  logic/animations.time.ts                      + when each animation and piece plays; the split
  logic/animations.time.test.ts                 +
  logic/animations.pose.ts                      + what the animations make of a piece at a time
  logic/units.ts                                + words as letters, words and lines; how many places an order has
  logic/pieces.ts                               + a layout as pieces: letters, words, lines
  logic/reach.ts                                + how far pieces go past the box
  logic/layout.ts                               ~ textStyleOf leaves `animations` out
  logic/editing.ts                              ~ no animations while words are typed
src/modules/subtitle/
  subtitle.cue.commands.ts                      ~ both cues keep whole animations
  README.md                                     ~
src/modules/kinetic/                            + the module
  index.ts  kinetic.ref.ts  kinetic.module.ts  kinetic.types.ts  kinetic.config.ts  README.md
  kinetic.points.ts                               textAnimationPresets, defineTextAnimation
  kinetic.presets.ts                              the fourteen presets
  kinetic.registry.ts                             KineticApi
  kinetic.commands.ts                             kinetic.add, change, remove
  kinetic.guards.ts
  kinetic.mcp.ts
  kinetic.commands.test.ts
  logic/make.ts                                   a preset as an animation of a clip
  logic/shared.ts                                 the animations several clips have
  ui/index.ts  ui/KineticSection.tsx  ui/AnimationItem.tsx  ui/AnimationRows.tsx
  ui/AddAnimation.tsx  ui/AnimationTile.tsx  ui/kinetic.edit.hook.ts
```

## Review focus

1. **Changing the words** of an animated text, also to one letter or only emoji: the animation still ends on time and nothing divides by zero. (Task 7)
2. **A very short clip** (a 0.2 s cue with a 1 s start and a 1 s end): both are seen, shrunk; the words aren't invisible throughout. (Task 7)
3. **A split in the middle of a start animation, or while one waits**, then a second split of the right half: every frame looks as before. (Task 7)
4. **Playing to the end of an animation** with an outline, a gradient, an italic font and letter spacing: no letter jumps on the frame it comes to rest. (Task 3)
5. **A long text** (500 letters by letter) while playing: the preview keeps its frame rate. (Task 3)

---

### Task 1: Bring in 3D's work

- [ ] **Step 1:** `git log --oneline feat/text-motion..master`, then `git merge master` in this worktree. Never rebase: the 3D session's commits are already on `master`.
- [ ] **Step 2:** `pnpm install --frozen-lockfile`, then `pnpm typecheck`, `pnpm lint` and `pnpm test` pass before anything is built on it.
- [ ] **Step 3:** If the 3D session moved `drawPicture`, `PictureDefinition` or `splitClips`, correct the paths in this plan's file tree in the same commit.

---

### Task 2: The data and its seams

**Files:** as the tree lists for `core`, `project`, `element`, `timeline`, `preview`, `transition`, `workspace` and `motion`; in `text`: `text.types.ts`, `text.config.ts`, `logic/animations.schema.ts`, `logic/animations.time.ts`, `logic/units.ts`, and `index.ts` for what `kinetic` needs of them.

**Interfaces, produced:**

```ts
// element.types.ts
interface ElementDefinition<P> {
  /** What each half of a clip keeps of its own values when it is split `at` after its start. Missing means all of them. */
  split?(props: P, cut: { duration: Micros; at: Micros }): { left: Partial<P>; right: Partial<P> };
}
interface DrawEnv {
  /** How long the clip is. */
  duration: Micros;
  /** Drawn as it rests, for a picture that stands for the clip. */
  still?: true;
}
interface PictureDefinition<P> {
  overflow?(props: P, env: { format: ProjectFormat; measure: TextMeasure }): number;
}

// text/logic/animations.schema.ts
const textAnimationsSchema: z.ZodType<TextAnimation[]>;
/** The entries that can be played: on, and as the schema says. Kept by list, so a frame costs nothing. */
function playable(list: unknown): readonly TextAnimation[];

// text/logic/animations.time.ts
/** When an animation plays, from the clip's start: outside the clip for what a split cut off. */
function animationSpans(list: readonly TextAnimation[], duration: Micros): Map<string, MotionSpan>;
/** When the piece at `place` of `places` plays inside `span`. */
function pieceSpan(span: MotionSpan, places: number, place: number, overlap: number): MotionSpan;
/** The share of its turn a loop's piece has done, or undefined while it rests. */
function loopShare(
  loop: TextLoopAnimation,
  places: number,
  place: number,
  t: Micros,
): number | undefined;
/** How many places an order has for these words, as they are drawn. */
function placesOf(words: string, by: TextUnit, order: TextOrder): number; // logic/units.ts, exported by `text` with `displayText`
function splitAnimations(
  list: readonly TextAnimation[],
  cut: { duration: Micros; at: Micros },
): { left: TextAnimation[]; right: TextAnimation[] };
```

- [ ] **Step 1: Types and schema** exactly as in the spec, in `text.types.ts` and the schema file. Ranges in `textConfig.animations.ranges`: `x`, `y` −20…20, `scale` 0…10, `rotation` −3600…3600, `opacity` 0…1, `spread` −2…5, `overlap` 0…1, `pivot` −2…2; at most 12 animations; ids unique in the list. The ease is `keyEase` without `value`; the points of a loop are in order.
- [ ] **Step 2: Shared with `project`.** `EdgeChannel<F extends string = MotionField>` and `LoopChannel<F>`; `edgeValue(channel, rest, away)` takes the value at rest instead of looking it up; both functions, and the parts of the channel schemas that are the same, are exported. `seededRandom` moves to `@/core`, its two copies go.
- [ ] **Step 3: Units.** `logic/units.ts`: letters by `Intl.Segmenter` (`grapheme`), words as runs without white space, lines by line break; empty ones aren't counted. A word in a joining script (Task 3, step 1) is one letter here. `placesOf` takes the words as drawn (`displayText`: "ß" in capitals is two letters).
- [ ] **Step 4: Timing**, by the spec's formulas. The room of a list is `duration` plus the longest `cut.before` and the longest `cut.after`; when the longest start (delay + duration) and the longest end don't fit in it, every start and end shrinks by one factor.
- [ ] **Step 5: The split.** An animation's stay is its wait and its movement: a start's from 0 to delay + duration, an end's from there to the clip's end. The left half keeps every start, and an end whose stay begins before the cut; the right half every end, and a start whose stay goes past the cut. A kept one gets the delay and duration it played with, and adds to its `cut`:

  |       | Left half: `after`                     | Right half: `before`                     |
  | ----- | -------------------------------------- | ---------------------------------------- |
  | start | what of its stay is past the cut, or 0 | `at`                                     |
  | end   | `duration − at`                        | what of its stay is before the cut, or 0 |

  Loops go to both; the right one's `delay` is `at` less.

- [ ] **Step 6: The timeline.** `splitClips` takes a fourth argument, `splitProps(clip, at)`, that gives both halves' `props`; `splitAt` fills it from the registry: `resolveProps(clip.props, definition.defaults(format))` in, `minimizeProps` before storing. Never `ElementApi.resolve`: it adds `transform`, which would land in `props`. Elements without `split` keep today's copy.
- [ ] **Step 7: Drawing's env.** Every place that calls an element's `draw` passes `duration: clip.duration` (the engine and `motion.picture.ts`; the latter also `still: true`), and `overflow` gets its env.
- [ ] **Step 8: The file version.** `workspaceConfig.versions.current` becomes 11 and today's 10 gets the name `motion`; `usesTextAnimations`: a clip of kind `text` whose `props.animations` is a list with something in it.
- [ ] **Step 9: `motion`:** `playRun` takes the player and the reduced-motion rule out of `playPart`, which then calls it; `index.ts` exports `pairOf` and `motionConfig`.
- [ ] **Step 10: Check the formulas** with a throwaway script: 5 pieces, 1 s, overlap 0.5 gives pieces of 333,333 µs every 166,667, the last ending at 1 s; overlap 1 gives all from 0 to 1 s; one piece fills the time; a start that waits 2 s and takes 1 s, split at 1 s, begins 1 s into the right half and never in the left; a loop has a share at negative times too.
- [ ] **Step 11:** Full check. Commit `feat(text): what a text animation is, when it plays and what a split keeps`.

---

### Task 3: Drawing pieces

**Files:** in `text`: `logic/pieces.ts`, `logic/animations.pose.ts`, `logic/reach.ts`, `text.draw.ts`, `text.draw.pieces.ts`, `text.proptype.ts`, `text.element.ts`, `text.module.ts`, `logic/layout.ts`, `logic/editing.ts`, `index.ts` (also exports `drawText`), README; `subtitle/subtitle.cue.commands.ts`.

**Interfaces, produced:**

```ts
/** A part of a line that moves by itself. `x` is its left edge and `y` its middle, from the box center. */
interface TextPiece {
  text: string;
  line: number;
  x: number;
  y: number;
  width: number;
  letters: { from: number; count: number };
}
/** One unit's movement: lengths in px, rotation in degrees, about a point from the box center. */
interface UnitMove {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  about: Vec2;
}
/** What the animations make of a piece: its moves from the outermost unit to the letter, and the band it shows in. */
interface PiecePose {
  moves: readonly UnitMove[];
  opacity: number;
  band?: { top: number; bottom: number };
}

function piecesOf(
  layout: TextLayout,
  style: TextStyle,
  by: TextUnit,
  measure: TextMeasure,
): TextPiece[];
function posesAt(
  props: TextProps,
  layout: TextLayout,
  env: { time: Micros; duration: Micros; measure: TextMeasure },
): Map<TextPiece, PiecePose>;
```

- [ ] **Step 1: Pieces**, from `logic/units.ts`. `x` is the width of the line up to the piece with it, less its own width. A word with letters of a joining script (`\p{Script=Arabic}`, `Syriac`, `Mongolian`, `Nko`) is one piece by letter too, and counts as one in `placesOf`. In a line whose first strong letter is right-to-left, places count from the right.
- [ ] **Step 2: Animations with different units on one text.** Pieces are cut at the finest unit any playable animation uses; each finds its place in every animation through the word or line it belongs to. Moves nest: all, line, word, letter, each about the pivot of its own unit. Animations of one unit and one pivot join into one move; with different pivots they follow the list.
- [ ] **Step 3: The pose.** Outside its span a piece of a start is at its far values before and at rest after; of an end the other way round. `away` runs by `ease`, through `edgeValue`. Scale and opacity multiply, the rest adds; opacity is held to 0…1. With `reveal`, `y` is in band heights, the piece isn't drawn while it is all the way out, and it has its `band` only while it moves. The band is the line height, at least `textConfig.animations.band` = 1.25 sizes.
- [ ] **Step 4: Draw.** `drawText` works out `playable(props.animations)`; with none, with `env.still`, or with every piece at rest and none by letter, it does what it does today. Else `drawPieces`, by the Drawing section of the spec: runs at rest joined (never in a text that has an animation by letter), shadows, outlines and fills in three passes per line (a shadow alone is drawn by painting the piece off the canvas with its shadow offset back, at `fill.opacity`), a scratch canvas for a see-through piece with an outline, the box's opacity, the reveal cut to the line's band (at least `textConfig.animations.band` = 1.25 sizes high). A piece at opacity 0 isn't drawn.
- [ ] **Step 5: The cursor:** a bar 0.06 sizes wide and one size high in the fill's paint, placed as the spec says; it blinks every 0.53 s, steady while letters come or go, and a start's goes 1 s after its last letter. Numbers in `textConfig.animations.cursor`.
- [ ] **Step 6: The element.** `animations: prop.custom("text-animations", {}, { hidden: true })`, default `[]`; `split` through `splitAnimations`; `overflow` is the shadow's reach plus how far the channels can take the widest piece. `textStyleOf` leaves `animations` out, so a subtitle style never picks them up. `EDIT_HIDDEN_STYLE` empties the list, so no cursor or half-gone box shows while typing. `constant`, already on `master` as always true, becomes false while the list has something playable.
- [ ] **Step 7: Cues.** `subtitle.splitCue` gives both cues the animations of the cue as it was. `mergeCues` keeps the starts and loops of the first and the ends of the second. None of them has a `cut`. `text` exports the one helper both use.
- [ ] **Step 8: Keep what was laid out.** Layout and pieces are kept for the last texts drawn (by words, style and unit) in a small `Map` with a cap in the config, and dropped when a font arrives. 3D's `createKept` is internal to `preview/gpu`, so it isn't used.
- [ ] **Step 9: Measure** in a plain browser page outside the app: 500 letters by letter with Rise at 1080p, median of 300 frames, with and without outline. Target 8 ms. Over it, bring the numbers to the owner before going on.
- [ ] **Step 10: Compare by pixels** in the same page, with outline, gradient, italic, letter spacing, a see-through fill and the word "office" in Inter and in a font with ligatures: the frame an animation comes to rest against the next ones, no difference over 2 of 255. By word and line, the same against the text without animations.
- [ ] **Step 11:** Full check. Commit `feat(text): text drawn by letter, word and line`.

---

### Task 4: Presets and the API

**Files:** `kinetic`: `index.ts`, `kinetic.ref.ts`, `.module.ts`, `.types.ts`, `.config.ts`, `.points.ts`, `.presets.ts`, `.registry.ts`, `logic/make.ts`; `bootstrap.ts`.

**Interfaces, produced:**

```ts
interface TextAnimationPreset {
  id: string;
  name: string;
  by: TextUnit;
  order: TextOrder;
  overlap: number;
  /** How long one piece takes; a loop: one turn. */
  each: Micros;
  reveal?: true;
  cursor?: true;
  pivot?: Vec2;
  /** One entry makes both Start and End. */
  edge?: { channels: TextChannel[]; ease: Record<"in" | "out", KeyEase>; endOrder?: TextOrder };
  loop?: { channels: TextLoopChannel[]; rest?: Micros };
}
function defineTextAnimation(preset: TextAnimationPreset): TextAnimationPreset;
const textAnimationPresets: Point<TextAnimationPreset>; // "kinetic.presets"

/** A preset as a new animation of a clip. */
function animationFrom(
  preset: TextAnimationPreset,
  when: TextWhen,
  id: string,
  clip: { text: string; duration: Micros },
): TextAnimation;

interface KineticApi {
  list(when?: TextWhen): readonly TextAnimationPreset[];
  find(id: string): TextAnimationPreset | undefined;
  supported(clip: Clip): boolean; // isTextClip
  playOnce(clipIds: readonly ClipId[], animationId: string): void;
}
// motion
interface MotionApi {
  /** Plays a stretch of the preview once, by the rules of `playPart`. */ playRun(
    run: PartRun,
    asked?: boolean,
  ): void;
}
```

- [ ] **Step 1: The length of a new one:** the time at which each piece takes `each`: `each · (1 + (m − 1)(1 − overlap))`, at least 0.2 s and at most 40 % of the clip. A loop: `each`.
- [ ] **Step 2: The presets**, their numbers in `kineticConfig`:

| id         | by, order                      | overlap | each    | far values                                  | in / out curve                  |
| ---------- | ------------------------------ | ------- | ------- | ------------------------------------------- | ------------------------------- |
| typewriter | letter, forward; End: backward | 0       | 0.045 s | opacity 0 `by` 0.001, cursor                | linear                          |
| fade       | letter, forward                | 0.7     | 0.35 s  | opacity 0                                   | ease / in                       |
| rise       | word, forward                  | 0.6     | 0.5 s   | y 0.6, opacity 0                            | snap / in                       |
| reveal     | word, forward                  | 0.7     | 0.6 s   | y 1 (one band), reveal                      | snap / in                       |
| slide      | letter, forward                | 0.75    | 0.45 s  | x −0.8, opacity 0                           | snap / in                       |
| pop        | letter, forward                | 0.6     | 0.4 s   | scale 0, opacity 0 `by` 0.25                | overshoot / anticipate          |
| drop       | letter, forward                | 0.7     | 0.7 s   | y −1.5, opacity 0 `by` 0.3                  | bounce / anticipate             |
| spin       | letter, forward                | 0.7     | 0.6 s   | rotation −90, scale 0.4, opacity 0 `by` 0.5 | snap / in                       |
| zoom       | word, forward                  | 0.6     | 0.45 s  | scale 2.2, opacity 0                        | snap / in                       |
| tracking   | letter, forward                | 1       | 0.9 s   | spread 0.35, opacity 0                      | snap / in                       |
| wave       | letter, forward                | 0       | 1.6 s   | y 0 → −0.15 → 0                             | the sine of `motionConfig.wave` |
| pulse      | word, forward                  | 0.4     | 1.2 s   | scale 1 → 1.12 → 1                          | the same                        |
| swing      | letter, forward                | 0.5     | 2 s     | rotation 0 → 8 → 0 → −8 → 0, pivot y −0.5   | the same                        |
| jitter     | letter, random                 | 0       | 0.4 s   | x, y ±0.03, rotation ±3                     | linear                          |

The curves of an Out come from `pairOf` of `motion`.

- [ ] **Step 3: `playOnce`**, through `MotionApi.playRun`, plays from 0.15 s before the animation to 0.4 s after it (an End: back to just before it starts; a Loop: whole turns up to about 3 s), with the numbers of `motionConfig.play`.
- [ ] **Step 4: The module:** tier `feature`, listed in `bootstrap.ts` after `motion`, `requires` only what it uses.
- [ ] **Step 5:** Full check. Commit `feat(kinetic): ready-made text animations`.

---

### Task 5: Commands and tools

**Files:** `kinetic.commands.ts`, `kinetic.guards.ts`, `kinetic.mcp.ts`, `kinetic.module.ts`, README.

| Command          | Tool                   | Input                                                                                                                                 | Returns                           |
| ---------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `kinetic.add`    | `kinetic_add`          | `clipIds`, `preset`, `when`, optional `by`, `order`, `overlap`, `duration`, `delay`, `ease`                                           | `{ animationId, clips }`          |
| `kinetic.change` | `kinetic_change`       | `clipIds`, `animationId`, the same optional values, `when`, `preset`, `on`, `rest`; null for `duration` or `ease` is the preset's own | `{ clips }`, those that changed   |
| `kinetic.remove` | `kinetic_remove`       | `clipIds`, optional `animationIds` (missing: all)                                                                                     | `{ clips }`                       |
| —                | `kinetic_list_presets` | optional `when`                                                                                                                       | id, name, whens, defaults, curves |

- [ ] **Step 1: Write them** with `ctx.mutate` on `clip.props.animations`, one undo step for all clips; an empty list is deleted from `props`. Nothing is written when nothing changes. One id for all the clips of one `kinetic.add`. A new `preset` or `when` starts the animation over and keeps its id and `delay`; a new duration or delay drops its `cut`; `cursor` stays with the preset.
- [ ] **Step 2: Failures**, all before writing: `kinetic.clip_not_found`, `kinetic.not_text`, `kinetic.unknown_preset`, `kinetic.wrong_when` (a loop preset as a start, `ease` on a loop, `rest` on an edge), `kinetic.not_found` (no clip has that animation), `kinetic.too_many` (over 12), `keyframe.unknown_curve`. Clips without the animation are left out; a value that is wrong for any clip that has it refuses the whole command.
- [ ] **Step 3: Descriptions** say the units, that spaces don't count, that `duration` is of the whole animation, and that it adds up with `motion_set`.
- [ ] **Step 4:** Full check. Commit `feat(kinetic): commands and tools for text animations`.

---

### Task 6: The section in the Animation tab

**Files:** `kinetic/ui/*`, `logic/shared.ts`, `kinetic.module.ts`, README.

- [ ] **Step 1: Where:** an `inspectorSections` item, `kinetic.section`, in the tab `motion` (export its id from `motion`), title "Text animations", ordered before `motion.tab`, `several: true`, for text clips.
- [ ] **Step 2: The list**, as sketched in the spec: one `FoldSection`-like row per animation with its name, "By word · Start", a switch and a bin with names for screen readers; one open at a time, the newest at first.
- [ ] **Step 3: The rows:** When, By, Order (`SelectField`: Forward, Backward, From the middle, From the edges, Random), Overlap (shown in %), Length ("One turn" in a loop), Waits ("Leaves early" at the end), Feel (not in a loop), Rest (loop only). Each in a `ResetRow` back to the preset's own. Order and Overlap are hidden when By is All. Slider ranges in `kineticConfig.rows`: Length 0.1–5 s, Waits 0–3 s, both can be typed to 60 s.
- [ ] **Step 4: Editing** (`kinetic.edit.hook.ts`), on `createPropsLive`: a slider previews `{ animations }` on every selected clip that has the animation and sends one `kinetic.change` on release, then `playOnce`. The live edit is dropped when the animation it began on is gone.
- [ ] **Step 5: Add:** a `Popover` with Start, End and Loop as a `SegmentedControl` and a grid of three tiles. A tile draws "Abc" in the clip's style with `drawText` on a 192×108 canvas. Still, it stands at 45 % of the animation. A click runs `kinetic.add`, closes, opens the new row and plays it.
- [ ] **Step 6: Several clips:** `logic/shared.ts` gives the animations that every selected text clip has, by id and `when`; values are the first clip's, "mixed" where they differ. Under the list, "Other animations differ between these clips" when some were left out.
- [ ] **Step 7: Keyboard:** Tab reaches every control, Escape closes Add and gives the focus back.
- [ ] **Step 8:** Full check. Commit `feat(kinetic): text animations in the Animation tab`.

---

### Task 7: Tests and a look at it

**Files:** `text/logic/animations.time.test.ts`, `kinetic/kinetic.commands.test.ts`, `workspace`'s format test.

- [ ] **Step 1: Timing.**

```ts
it("ends on time whatever the words", () => {
  for (const places of [1, 2, 7, 500])
    expect(pieceSpan({ from: 0, to: 1_000_000 }, places, places - 1, 0.6).to).toBe(1_000_000);
});
it("shrinks a start and an end that don't fit", () => {
  const spans = animationSpans([start(1_000_000), end(1_000_000)], 200_000);
  expect(spans.get("start")).toEqual({ from: 0, to: 100_000 });
  expect(spans.get("end")).toEqual({ from: 100_000, to: 200_000 });
});
```

- [ ] **Step 2: The split looks the same.** For a start, a start that waits 1 s, an end, an end that leaves 1 s early and a loop on a 4 s clip, cut at 0.3 s, 0.8 s and 3.5 s, and the right half again 0.1 s in: the share each piece has done, sampled every 1/60 s over the pieces, equals that of the whole clip within 1e-3 (whole microseconds).
- [ ] **Step 3: The document**, on a kernel with the text element: `kinetic.add` on two clips is one undo step and undo gives back the same document; a refused command (`wrong_when`) changes nothing; `timeline.splitAt` keeps an untouched text's `props` as they were.
- [ ] **Step 4: The file:** a document with an animated text is version 11, one without stays at the version it had; a broken entry in `animations` is ignored by `playable`.
- [ ] **Step 5: In the app, with the owner's yes** and with the 3D session's app closed: every preset at start, end and loop; two stacked; one with the clip's own Slide; words changed; a split; a mask and a transition on an animated text; an Arabic word and an emoji; an export compared with the preview at three times. Give the owner a contact sheet.
- [ ] **Step 6:** Delete any test that doesn't meet rule 3. Full check. Commit `test(text): what guards text animations`.

---

### Task 8: Close

- [ ] READMEs of `text`, `kinetic`, `element`, `timeline`, `workspace`, `subtitle` and `motion`; the module tables of `docs/`; the changelogs in English and Spanish.
- [ ] `docs/motion-graphics.md`: Text animation presets to 75, Text animators to 25, Stagger's letters and words; stage 2 marked as begun.
- [ ] Ask the owner for their yes to add `kinetic` and its point to `CLAUDE.md`.
- [ ] A review of the whole branch by a fresh reviewer on the strongest model.
- [ ] Merge `master` in once more, full check, then with the owner's yes merge `feat/text-motion` into `master` from the main checkout, when the 3D session has nothing uncommitted there.
- [ ] Delete this plan. The spec stays until stage 3 is done.
