# Keyframes stage 5: curves and fills

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fill is one value, a color or a gradient, and each key holds either; Spring, Steps and the user's own saved curves join the presets; smooth keys stay smooth wherever a value is changed.

**Architecture:** `Paint` (`"#rrggbb"` or a `Gradient`) becomes a value kind of its own: one schema, one blend, one property, one control, one cell. Two unlike paints are matched while reading, so a key always keeps exactly what was set on it. Settling smooth keys moves from `keyframe` into `animation.write`, the one way every module writes keys. Curves of every source are one list in `keyframe`.

**Tech Stack:** TypeScript strict, React 19, Zustand, Zod 4, Vitest. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-27-keyframes-core-design.md` (Fills, The curves strip, After stage 1). The look: `/home/mcris112/Documents/Cloudy Clip/Curves and gradients prototype.html`, version 3.

## Global constraints

- `CLAUDE.md` is binding. A task is done when `pnpm typecheck`, `pnpm lint` and `pnpm test` pass. Run `pnpm docs:tree` after adding, moving or removing a file.
- **No loose constants.** Every number is in the table under Numbers, in the config named there. A number missing from it goes in that module's config, never in the file that uses it.
- **No compatibility code**, with one exception the user approved: Task 4's conversion of older project files.
- Commits on `master`, one per task, `git add` by explicit path. Never push, stash, amend, reset or checkout. No `Co-Authored-By` or any other attribution line.
- Never open, change or save a project in `/home/mcris112/Documents/Cloudy Clip/`. Nobody runs the app: that needs the user's yes.
- Tests only for the document's integrity, or a bug nothing else would catch. Task 10 prunes the rest.
- Texts for people are plain and short: no ids, no code words.

## Decisions

| Question                              | Answer                                                                                                                       |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| What is a fill?                       | `type Paint = string \| Gradient`. A plain color stays plain text, so tools and presets that send `"#ffffff"` read naturally |
| Where is it?                          | `fill.paint` on text (beside `fill.opacity`), `fill` on a solid clip and on a library solid                                  |
| A color key next to a gradient key?   | The color takes the gradient's shape (type, angle, stops) while it is read, so only colors change. Nothing is stored         |
| Gradients with 2 and 3 stops?         | Matched while read: the widest gap is halved with the color it has there, which changes nothing to see                       |
| Linear next to radial?                | Colors and stops blend, the type changes at the next key                                                                     |
| Overshoot, Elastic, Spring on a fill? | Progress stays in 0 to 1, as `bounded` does: a stop can't leave the bar                                                      |
| The switch, with keys?                | Changes the key at the playhead, or adds one there. The other keys stay                                                      |
| Color to Gradient makes?              | A gradient from that color to a darker one, or to a lighter one when the color is dark                                       |
| Gradient to Color makes?              | Its first stop's color. The gradient isn't remembered: undo brings it back                                                   |
| Which spring is "Spring"?             | Any: a curve of a family keeps its preset's name whatever its numbers are, as Hold does wherever it jumps                    |
| Can agents save curves?               | No. They list and use them (the user's own setting, like the theme)                                                          |

## Reuse

| Need                        | What is used                                                                     | What goes away                                                                                                 |
| --------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Blending two gradients      | `mixed()` in `project/logic/blend.ts`, also for the color in the middle of a gap |                                                                                                                |
| Color or gradient editor    | `ColorField`, `GradientField`, `SegmentedControl` inside one new `PaintField`    | The Color/Gradient switch written three times (text, solid, `SolidDialog`), `GradientControl`, `prop.gradient` |
| Picking in a panel row      | `ColorCell`'s open, hold, save and cancel, as `cell.picker.hook.ts`              | Its copy in `PaintCell`                                                                                        |
| Settling smooth keys        | `settleSmooth`, moved as it is                                                   | `keyframe.write.ts` (`editSettled`, `writeSettled`)                                                            |
| A knob on the graph         | `Grip`, `SPOT_GRIPS`, `drawKnob`, `drawCorners`                                  |                                                                                                                |
| Numbers of a curve          | `EASE_KINDS[kind].params`, `NumberField`                                         |                                                                                                                |
| Saved curves                | `createSavedStore`, as `sound.presets.store.ts`                                  |                                                                                                                |
| Switching one side of a key | `SIDE_SWITCHES`, `switched()`, `turned()`                                        | The panel's own way to do it: it runs the agents' command                                                      |

**Patterns.** Tables hold what varies (`BLENDS`, `EASE_KINDS`, `VALUE_CELLS`, `SIDE_SWITCHES`, `GRIPS`): this stage adds entries, never an `if (kind === …)` elsewhere. `defineEasePreset` is the only new declaration helper.

## Numbers

| Config                                        | Name                                  | Value                                                                                                | For                                                                                |
| --------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `projectConfig`                               | `gradient.stops`                      | `{ least: 2, most: 8 }`                                                                              | Schema                                                                             |
|                                               | `gradient.maxAngle`                   | 3600                                                                                                 | Schema                                                                             |
|                                               | `ease.spring`                         | `{ bounces: 3, decay: 5 }`                                                                           | Preset Spring                                                                      |
|                                               | `ease.steps`                          | `{ count: 6 }`                                                                                       | Preset Steps                                                                       |
| `kitConfig` (new, `src/ui/kit/kit.config.ts`) | `gradient.stops`, `gradient.maxAngle` | as above                                                                                             | `GradientField`; `ui` can't import `project`, so a comment on both names the other |
|                                               | `gradient.decimals`                   | 3                                                                                                    | A dragged stop's place (was `* 1000`)                                              |
|                                               | `paint.shade`                         | 0.45                                                                                                 | How far a new gradient's second color goes to black or white                       |
|                                               | `paint.darkBelow`                     | 0.35                                                                                                 | Under this brightness it goes to white                                             |
| `keyframeConfig`                              | `curves.nameMax`                      | 40                                                                                                   | Letters of a saved curve's name                                                    |
|                                               | `curves.firstName`                    | `"My curve"`                                                                                         | Offered when saving                                                                |
|                                               | `curves.storageKey`                   | `"cloudy-clip.curves"`                                                                               | `localStorage`                                                                     |
| `animationConfig` (new)                       | `sides.*`                             | moved from `keyframeConfig.graph`: `leastReach`, `slopeStep`, `speedSlack`, `sameLength`, `paceStep` | Task 5                                                                             |
| `workspaceConfig.versions`                    | `current`                             | 9                                                                                                    | Files with a fill                                                                  |
|                                               | `curves`                              | 8                                                                                                    | What `current` was                                                                 |

## File tree

```
src/core/notifications/
  notifications.ts, notifications.types.ts ~ 8   a notification can carry one action (Undo)
src/app/Notifications.tsx               ~ 8
src/ui/
  kit/kit.config.ts                     + 2   numbers of the gradient and paint fields
  kit/kit.gradient.ts                   ~ 2   gradientFrom, colorOf
  kit/kit.types.ts, ui/index.ts         ~ 2   PaintValue, PaintField
  kit/PaintField.tsx                    + 2   Color | Gradient and the editor of the one that is on
  kit/GradientField.tsx                 ~ 2   its numbers from kit.config
src/modules/project/
  project.types.ts, index.ts            ~ 1 4 6   Paint; Solid.fill; EasePresetId + spring, steps
  project.config.ts                     ~ 1 6
  logic/paint.ts                        + 1   matching two paints
  logic/paint.schema.ts                 + 1   gradientSchema (from element), paintSchema
  logic/mixed.ts                        + 1   mixed, mixedText: moved out of blend.ts
  logic/blend.ts, keys.schema.ts        ~ 1   the blend "paint"
  logic/animate.test.ts                 ~ 1
  logic/ease.ts, ease.test.ts, ease/ease.types.ts     ~ 6   Spring and Steps; family, knob; presetOf leaves (7)
  logic/ease/{plain,spring,steps}.ts    ~ 6
src/modules/element/
  logic/gradient.ts -> logic/paint.ts   ~ 2   paintStyle, paintCss, defaults; the schema leaves
  logic/{props,schema,layout,names}.ts  ~ 2 4 prop.paint (2); prop.gradient goes (4)
  logic/{keyable.ts, schema.test.ts}    ~ 2 4
  element.types.ts, element.keys.ts, index.ts ~ 2 3 4
src/modules/animation/
  animation.types.ts, logic/field.ts, animation.guards.ts ~ 3   keyField.paint
  animation.config.ts                   + 5
  animation.write.ts, animation.edit.ts ~ 5   settles smooth keys
  logic/{slopes,shaping,settle}.ts      + 5   moved from keyframe/logic
  index.ts                              ~ 3 5
src/modules/inspector/ui/controls/
  PaintControl.tsx                      + 2
  GradientControl.tsx                   - 4
  index.ts, ColorControl.tsx            ~ 2 4
src/modules/inspector/inspector.config.ts + 2   the swatches both controls repeated
src/modules/solid/
  solid.element.ts, solid.commands.ts, solid.types.ts, solid.commands.test.ts ~ 4
  ui/SolidDialog.tsx, ui/SolidTile.tsx  ~ 4
src/modules/media/ui/MediaViewer.tsx     ~ 4   a library solid shows its gradient (today only its color)
src/modules/text/
  text.element.ts, text.types.ts, text.draw.ts ~ 4
  logic/layout.ts, logic/presets.ts, ui/TextEditor.tsx ~ 4
src/modules/subtitle/
  logic/presets.ts, subtitle.mark.commands.ts, subtitle.commands.test.ts ~ 4
src/modules/workspace/
  logic/format.paint.ts                 + 4   older fills become one value
  logic/format.ts, format.versions.ts, format.test.ts, workspace.config.ts ~ 4
src/modules/transition/                       no change: its Ease option reads EASE_PRESETS
src/modules/keyframe/
  logic/{slopes,shaping,settle}.ts      - 5   moved; importers follow
  keyframe.write.ts                     - 5
  logic/slopes.test.ts                  -> animation/logic/slopes.test.ts  5
  keyframe.config.ts, keyframe.types.ts, keyframe.graph.types.ts ~ 5 6 7
  ui/ValueCell.tsx, ui/ColorCell.tsx    ~ 3
  ui/PaintCell.tsx, ui/cell.picker.hook.ts + 3
  ui/curve.draw.ts                      ~ 3 6
  logic/knobs.ts, ui/grips/knob.grip.ts + 6
  ui/grips/index.ts, keyframe.grips.types.ts ~ 6
  ui/CurveNumbers.tsx                   + 6   the numbers beside the curve's name
  ui/CurveTag.tsx                       ~ 6 7
  keyframe.points.ts                    + 7   easePresets, defineEasePreset
  keyframe.curves.store.ts              + 7   the saved curves
  keyframe.curves.ts                    + 7   every source as one list
  ui/curves.hook.ts                     + 7
  keyframe.module.ts, keyframe.guards.ts, keyframe.mcp.ts, index.ts ~ 7 9
  keyframe.{ease,edit,change}.commands.ts ~ 5 7
  ui/{CurveTiles,PresetStrip,KeyEditorForm}.tsx, ui/picked.curve.hook.ts ~ 7 8
  ui/SaveCurve.tsx, ui/CurveName.tsx, ui/saved.menu.hook.ts + 8
  keyframe.side.command.ts              + 9
  logic/switches.ts, ui/panel.actions.hook.ts ~ 9
docs and READMEs                        ~ every task its own; 10 closes
```

---

### Task 1: The paint value and how it blends

**Model:** sonnet

**Files:** create `project/logic/paint.ts`, `project/logic/paint.schema.ts`, `project/logic/mixed.ts`; modify `project.types.ts`, `project.config.ts`, `logic/blend.ts`, `logic/keys.schema.ts`, `index.ts`, `element/logic/gradient.ts`, `element/logic/schema.ts`, `element/index.ts`, `solid.commands.ts`; test `logic/animate.test.ts`.

**Interfaces produced:**

```ts
/** What a shape is filled with: a "#rrggbb" color or a gradient. */
export type Paint = string | Gradient;
// KeyTrack.blend gains "paint"
export const gradientSchema: z.ZodType<Gradient>; // moved from element, numbers from projectConfig.gradient
export const paintSchema: z.ZodType<Paint>; // hexColor or gradientSchema
/** Two unlike paints as gradients of one shape, ready to blend member by member. */
export function matchPaints(a: Paint, b: Paint): readonly [Gradient, Gradient];
```

- [ ] **Step 1: failing tests** in `animate.test.ts`, `describe("a paint")`, on a two-key `paint` track read with `trackValue`:
  - two colors `#000000` and `#ffffff`: `#808080` halfway, as a `color` track gives.
  - color `#ff0000` to a gradient (`linear`, 90, stops `#0000ff` at 0 and `#00ff00` at 1): a quarter in it is `linear`, angle 90, two stops at 0 and 1; at the first key the value **is** the text `#ff0000`, at the second it equals the stored gradient.
  - 2 stops to 3 stops: 1 µs after the first key and 1 µs before the second, the color at 0, 0.25, 0.5, 0.75 and 1 along the gradient is within 1 of 255 of the key's own.
  - ease `elastic`: every `at` and `opacity` stays in 0 to 1 at 50 times.
  - linear to radial: `linear` until the second key.
  - `keyTrackSchema` refuses a `paint` track with a value that is neither, and one with a `value` ease.
- [ ] **Step 2:** `pnpm vitest run src/modules/project/logic/animate.test.ts` fails on them.
- [ ] **Step 3: implement.** `matchPaints` sorts the stops by `at`, gives a color the other's `type`, `angle` and stops (each stop that color, `opacity` 1), then evens the counts:

```ts
/** The same gradient with `count` stops: the widest gap is halved, with the color it has there. */
function withStops(stops: readonly GradientStop[], count: number): GradientStop[] {
  const out = [...stops].sort((a, b) => a.at - b.at);
  const gap = (i: number) => out[i + 1]!.at - out[i]!.at;
  while (out.length < count) {
    let widest = 0;
    for (let i = 1; i < out.length - 1; i++) if (gap(i) > gap(widest)) widest = i;
    out.splice(widest + 1, 0, middle(out[widest]!, out[widest + 1]!));
  }
  return out;
}
```

`middle` is `mixed(a, b, 0.5)`. `mixed` and `mixedText` move from `blend.ts` to `logic/mixed.ts`, since `blend.ts` imports `paint.ts` and both need them. `BLENDS.paint.between`: progress clamped to 0..1; 0 gives `a.value` and 1 gives `b.value`, untouched; two colors blend as `color` does; else `mixed(...matchPaints(a, b), p)`.

- [ ] **Step 4:** tests pass, full check, `project` README (Blending), commit `feat(project): a fill value that blends colors with gradients`.

### Task 2: One property and one control for it

**Model:** sonnet

**Files:** create `ui/kit/kit.config.ts`, `ui/kit/PaintField.tsx`, `inspector/ui/controls/PaintControl.tsx`; rename `element/logic/gradient.ts` to `paint.ts`; modify the `element`, `ui` and `inspector` files marked 2.

**Interfaces**

- Consumes: `Paint`, `paintSchema`.
- Produces:

```ts
prop.paint(o?: PropUi & { opacity?: string }): PropSpec<Paint>; // kind "paint", control "paint"
export function paintStyle(ctx, paint: Paint, width: number, height: number): string | CanvasGradient;
export function paintCss(paint: Paint): string;
// @/ui
export type PaintValue = string | GradientValue;
export function gradientFrom(color: string): GradientValue;
export function PaintField(props: {
  label: string; value: PaintValue; opacity?: number; disabled?: boolean;
  recents?: readonly string[]; swatches?: readonly string[];
  onChange(value: PaintValue, opacity: number | undefined, info: ColorChangeInfo): void;
}): JSX.Element;
```

- [ ] **Step 1:** `kitConfig` holds the numbers of `GradientField` and the paint ones. `GradientField` reads them, no other change to it.
- [ ] **Step 2:** `PaintField`: `SegmentedControl` Color | Gradient, under it `ColorField` or `GradientField`. The switch is one finished change (`done: true`). `gradientFrom(color)`: linear, angle 0, the color at 0 and its shade at 1, both opaque.
- [ ] **Step 3:** `prop.paint` in `props.ts`, `schema.ts`, `defaultControl`. In `layout.ts` (two places) and `names.ts` the test for a sibling opacity asks for `spec.opacity`, not for `kind === "color"`, so both kinds get it.
- [ ] **Step 4:** `PaintControl`: on `PaintField`, with the opacity `ColorControl` handles. `ColorControl` stays for plain colors (outline, shadow). Live while dragged, one commit on release, the changed color pushed to the recent ones. The swatches both controls repeat move to `inspector.config.ts` (new) as `inspectorConfig.swatches`.
- [ ] **Step 5:** full check, READMEs of `ui`, `element`, `inspector`, commit `feat(element): a property that is a color or a gradient`.

`prop.gradient` and its control stay until Task 4, so every commit works.

### Task 3: Keys on a fill, in the panel and on the graph

**Model:** sonnet

**Files:** those marked 3.

**Interfaces**

- Produces: `PaintKeyField = KeyFieldOf<"paint">`, in `KeyField`; `keyField.paint(field)`.

- [ ] **Step 1:** `blendOf` gives `"paint"` for the kind `paint`; `element.keys.ts` makes the field; `checkKeyValue` checks with `paintSchema`.
- [ ] **Step 2:** `cell.picker.hook.ts` takes from `ColorCell` what isn't about colors: open and closed, the value held while dragging, save, cancel, Escape in a drag dropping it, following a value changed from outside. `ColorCell` uses it and behaves as before.
- [ ] **Step 3:** `PaintCell`: a swatch painted with `paintCss`, the hex beside it for a color and the word **Gradient** for a gradient. It opens `PaintField` without opacity. The swatch follows the playhead through the DOM, as `ColorCell`'s does.
- [ ] **Step 4:** in `curve.draw.ts` a `paint` key's diamond is filled with `paintStyle` over the diamond's own box, the canvas moved to the key while it is filled. `color` goes through the same call.
- [ ] **Step 5:** in every file of the list `grep -rn 'blend [=!]== "' src/modules` gives, check `paint` takes the right side of the test, and say in the report what each does. Expected: all already right, since they ask for `number` or `step`.
- [ ] **Step 6:** full check, READMEs of `animation` and `keyframe`, commit `feat(keyframe): keys on a fill`.

### Task 4: Text and solids use it, older projects are converted

**Model:** opus. The one task that can damage a project.

**Files:** those marked 4.

**Interfaces**

- Produces: text `fill: prop.group({ label: "Fill" }, { paint: prop.paint({ label: "Fill", opacity: "opacity" }), opacity })`; solid `fill: prop.paint({ label: "Fill" })`; `Solid.fill: Paint` in place of `color`, `fillType`, `gradient`; `convertPaint(document: unknown): void` in `format.paint.ts`.

- [ ] **Step 1: failing tests** in `format.test.ts`, `describe("fills of older files")`, each a version 8 file read with `decodeProject`:
  - a text clip with `fill: { type: "gradient", color, gradient, opacity: 0.5 }` gives `fill: { paint: gradient, opacity: 0.5 }`; with `type: "color"`, or none, the color; with neither type nor color, no `paint` (the default is white, as before).
  - `type: "gradient"` without a stored gradient gives `DEFAULT_GRADIENT`: values equal to the default were never stored.
  - the same for a solid clip (`fillType`, `color`, `gradient` to `fill`), a library solid and a subtitle style's `props`.
  - keys on `fill.color` of a text become the track `fill.paint` with `blend: "paint"`, and on a solid `color` becomes `fill`, with the same ids, times, values, curves, `smooth` and loops.
  - keys on a color that didn't show (the fill was a gradient) are dropped, and so are keys on the type, with a warning.
  - a clip whose `props.fill` isn't an object, and one whose `animation` isn't, still give a result or `workspace.damaged`, never a thrown `TypeError`.
  - a converted document saved and read again is the same; its file says version 9; one without any fill still says what it said.
- [ ] **Step 2:** they fail.
- [ ] **Step 3:** `convertPaint` runs in `decodeProject` for `version < 9`, on the raw document before `documentSchema`, changing only plain objects. One table says where fills are, so nothing is written twice:

```ts
/** Where files up to version 8 keep a fill, by the kind of clip. */
const OLD_FILLS = {
  text: { group: "fill", type: "type", into: "paint" },
  solid: { group: undefined, type: "fillType", into: "fill" },
} as const;
```

- [ ] **Step 4:** the two elements, `drawSolid` and `text.draw.ts` through `paintStyle`, `TextEditor` through `paintCss` (the caret takes the first stop's color, as now), the text and subtitle presets (`fill: { paint: "#ffffff", opacity: 1 }`), the solid commands (`fill: paintSchema`, required when creating), `SolidDialog` on `PaintField`, `SolidTile`, and `MediaViewer`, which today shows a gradient solid as its plain color. Tool texts that name `fillType`, `fill.color` or `gradient` follow: `grep -rnE 'fillType|fill\.(type|color|gradient)' src docs` ends with hits only in `format.paint.ts` and its test.
- [ ] **Step 5:** `prop.gradient`, `GradientControl` and the kind `gradient` go. `schema.test.ts` tests `prop.paint`.
- [ ] **Step 6: check on copies.** Copy every `*.cclip` of `/home/mcris112/Documents/Cloudy Clip/` to the scratchpad. A throwaway script (not committed) reads each copy with the old and the new `decodeProject` (`git show HEAD:…` for the old one) and compares, for every text, solid and style, the color or gradient that shows at the clip's start, middle and end. Report counts only, never names or contents. Zero differences, or the task isn't done.
- [ ] **Step 7:** full check, READMEs of `text`, `solid`, `subtitle`, `workspace`, commit `feat: a fill is one value on text and solids`.

### Task 5: Smooth keys stay smooth wherever a value changes

**Model:** opus

**Files:** those marked 5.

**Interfaces**

- Produces, from `@/modules/animation`:

```ts
write(ctx, edits: readonly KeyEdit[], settle?: SettleOptions | false): Promise<void>;
editKeys(ctx, keys, change, options?: { shapes?: boolean; settle?: false }): Promise<void>;
// and, for the graph: SIDES, KeySide, SideHandle, SettleOptions, sideHandle, inLine, turned, settleSmooth, alignKeys…
```

- [ ] **Step 1: failing tests** in `animation.write.test.ts`: three keys, the middle one smooth, on a clip's `transform.y`.
  - `element.setProps` with `at` on the middle key and another value: the key is still `smooth` and `inLine`.
  - the same through `element.setProps` with `at` between two keys, beside the smooth one.
  - an edit that names the key in `settle.named`, and one with `settle: false`, store the track as given.
- [ ] **Step 2:** move `slopes.ts`, `shaping.ts` and `settle.ts` with `git mv`, then what they need (`SideHandle`, `Handled`, `KeySide`, `SettleOptions`, `graphNumber`, the five numbers). No line of logic changes in this step; `keyframe` imports them from `@/modules/animation`. Nothing of `animation` may import `keyframe`.
- [ ] **Step 3:** `write` settles each track against the one its owner has, before it is checked. `editKeys` passes `shapes` on as `editSettled` did. `keyframe.write.ts` goes and its callers use the two directly.
- [ ] **Step 4:** `keyframe.setEase` settles on its own, with both `named` and `given`: it passes `settle: false`. Say in the report, for each other caller of `write` (`path`, `sound`, `mask`, `tint`, `keyframe.writeSpan`, `clearKeys`, `setLoop`), whether settling now changes what it stores. A drawn stroke (`writeSpan`) must be stored as drawn.
- [ ] **Step 5:** every existing keyframe test passes unchanged except for its imports. Full check, both READMEs, commit `feat(animation): smooth keys stay smooth from the inspector and the canvas`.

### Task 6: Spring and Steps, with a knob and their numbers

**Model:** opus

**Files:** those marked 6.

**Interfaces**

- Produces:

```ts
// EaseKind
/** Every curve of this kind goes by its preset's name, whatever its numbers. */
family?: true; // hold, spring, steps
/** The one point on the graph that shapes it: a share of the time, and how far along the way it is. */
knob?: {
  at(ease: E): { u: number; p: number } | undefined;
  /** `p` missing: the height means nothing here, only the time counts. */
  pull(ease: E, to: { u: number; p?: number }): E;
};
```

- [ ] **Step 1:** presets `spring` and `steps`, in this order: Linear, Ease in, Ease out, Ease, Snap, Anticipate, Overshoot, Bounce, Elastic, Hold, Jump, Spring, Steps. The transitions' Ease option gets both without a change. Labels in `params`: `decay` becomes **Settle**, `count` becomes **How many**.
- [ ] **Step 2:** `presetOf`: an exact match, else the first preset of the same kind when the kind is a `family`, else `"custom"`. This replaces the line about `withCorner`; Hold and Jump keep their names (their tests stay).
- [ ] **Step 3: the knobs.** Spring sits on its first swing past the value, Steps on its first step:

```ts
// spring
at: (e) => {
  const u = 1 / (2 * e.bounces);
  return e.bounces < 1 ? undefined : { u, p: spring.progress(e, u) };
};
// pull: bounces = round(1 / u) / 2, in 1..most; then the settle that puts that swing at p:
//   decay = -ln((p - 1) / (1 - at)) / at, in its range, to its step; unchanged when p is missing or at is 1
// steps
at: (e) => ({ u: 1 / e.count, p: 1 / e.count });
// pull: count = round(1 / u), in its range
```

`p` at or under 1 gives the most settle, `u` at or under 0 the most bounces or steps. Never `NaN`.

- [ ] **Step 4:** `knobGrip` after `cornerGrip` in `SPOT_GRIPS`, on the parts the strip would change, `yieldsTo: keyGrip`, drawn as a handle's knob. On a track that isn't a number, or between two equal keys, its height is the line's and `p` isn't passed. None in Speed. The readout says `Bounces 4 · Settle 3.2` or `How many 8`. One undo step, Escape drops it.
- [ ] **Step 5:** `CurveNumbers` in `CurveTag`: a `NumberField` per entry of `params`, for a kind with a `knob`. Dragged or typed, one undo step. The tag's measured width includes it.
- [ ] **Step 6: one test** in `ease.test.ts`: for spring and steps, `pull(at(e))` gives back `e` for the presets, and pulls to 0, 1 and past both stay valid by the kind's schema.
- [ ] **Step 7:** full check, READMEs, commit `feat(keyframe): Spring and Steps, shaped on the graph`.

### Task 7: Every curve in one list

**Model:** sonnet

**Files:** those marked 7.

**Interfaces**

- Produces:

```ts
export interface CurvePreset {
  id: string;
  label: string;
  ease: KeyEase;
  hint?: string;
}
export interface ListedCurve extends CurvePreset {
  source: "builtin" | "addon" | "saved";
}
export const easePresets = definePoint<CurvePreset>("keyframe.easePresets", { keyOf: (p) => p.id });
export const defineEasePreset = (preset: CurvePreset) => preset;
export interface CurveList {
  // KeyframeApi.curves
  list(): readonly ListedCurve[]; // builtin, addon, saved; the same array until one changes
  subscribe(listener: () => void): () => void;
  ease(id: string): KeyEase | undefined;
  nameOf(ease: KeyEase | undefined): ListedCurve | undefined;
  save(label: string, ease: KeyEase): ListedCurve;
  rename(id: string, label: string): void;
  remove(id: string): void;
  restore(curve: ListedCurve, index: number): void;
}
```

- [ ] **Step 1:** the store, on `createSavedStore`: each saved entry is parsed on its own with `keyEase`, so one that no longer parses is dropped alone (as `sound.presets.store.ts`). Ids from `createId("curve")`.
- [ ] **Step 2:** `presetOf` leaves `project` and becomes `nameOf`, over the whole list; its tests in `ease.test.ts` and `keyframe.commands.test.ts` follow it. An addon's preset that `keyEase` refuses, is a `value` curve, or takes a built-in's id is left out and logged.
- [ ] **Step 3:** `useCurves()` with `useSyncExternalStore`. `CurveTiles`, `PresetStrip`, `CurveTag`, `KeyEditorForm` and `picked.curve.hook.ts` read it. `EasePresetId` stays for `firstEase`; what takes any curve takes `string`.
- [ ] **Step 4:** `askedEase(ctx, ease)` reads `keyframeRef`'s list in the four commands that take a curve. `keyframe_list_eases` returns `[{ id, label, ease, source }]` and its text says a saved curve is the user's own, to use but not to change.
- [ ] **Step 5:** full check, README with an addon's example, commit `feat(keyframe): curves from addons and from the user in one list`.

### Task 8: Saving a curve

**Model:** sonnet

**Files:** those marked 8.

- [ ] **Step 1:** `notify(level, message, action?: { label: string; run(): void })`: the toast shows it as a button that closes it.
- [ ] **Step 2:** `PresetStrip`: **Saved:** and the user's curves after the built-in and addon ones, and **Save curve** at the right end, outside what scrolls. Off, with a tooltip that says why: no part picked, the parts differ, it is already in the list, or its handles are measured in this value's own units.
- [ ] **Step 3:** `SaveCurve`: a popover with the curve's picture and a name, `My curve` or `My curve 2` offered and selected. Enter saves, Escape closes. A blank name can't be saved, a name in use gets the next number.
- [ ] **Step 4:** right click on a saved curve: **Rename** (`CurveName`, the same box) and **Delete**, which says `Deleted "Logo pop"` with **Undo**. Keys that use it keep their shape.
- [ ] **Step 5:** the same **Saved** group in `CurveTiles`.
- [ ] **Step 6:** nothing here runs a command or enters the history. Full check, README, commit `feat(keyframe): save your own curves`.

### Task 9: One side of a key, for agents too

**Model:** sonnet

**Files:** those marked 9.

**Interfaces**

- Produces: `keyframe.setSide`, tool `keyframe_set_side`: `{ keys: KeyRef[], side: "in" | "out" | "both", handle?: boolean, hold?: boolean, speed?: number }`, returns `{ changed }`.

- [ ] **Step 1:** `switched(found, sides, what, on)`: whether to switch on is given, not worked out inside. The panel works it out with `sideState` and runs `setSide`, so people and agents take the same way.
- [ ] **Step 2:** `speed` in units per second, on number fields only, through `turned()`. A smooth key turns both its sides.
- [ ] **Step 3:** fails with `animation.owner_not_found`, `animation.key_not_found`, `animation.invalid_value` (none of the three given, `handle` or `speed` together with `hold: true`, or a speed on a field that isn't a number) or `keyframe.no_side` with the words of `SideSwitch.blocked`, changing nothing. Its text says lining up a smooth key is `keyframe_set_ease` with `smooth: true`.
- [ ] **Step 4: one test** in `keyframe.commands.test.ts`: a handle off, on again and a speed, read back with `sideHandle`; the hold with `speed` refused, the document unchanged.
- [ ] **Step 5:** full check, README, commit `feat(keyframe): set one side of a key with a tool`.

### Task 10: Close keyframes

**Model:** sonnet; the review of the whole stage on opus.

- [ ] **Step 1:** prune the tests this stage added to those that guard a document: the conversion, the blend, smooth keys from other modules, refused input.
- [ ] **Step 2:** `CHANGELOG.md` and `CHANGELOG.es.md`: gradients that move, a color that turns into a gradient, Spring and Steps, saved curves, smooth keys from the inspector and the canvas. `docs/motion-graphics.md`: the keyframes and gradient rows and the order of work.
- [ ] **Step 3:** all five stages are then done. What is still true in the spec (decisions, what was left out, open gaps) goes to the READMEs of `keyframe`, `animation` and `project`; then the spec and this plan are deleted.
- [ ] **Step 4:** full check, commit `docs: close the keyframes work`.

---

## Review focus

1. **An older project loses or changes a fill.** Task 4, steps 1 and 6.
2. **A jump in the picture** right after or before a key where the number of stops differs. Task 1's third test.
3. **A Spring or Overshoot on a gradient** puts a stop outside the bar, and the canvas throws. Task 1's fourth test.
4. **Dragging a value in the inspector** next to a smooth key turns handles the user set by hand on a key that isn't smooth. Task 5: only smooth keys are ever turned.
5. **A saved curve is deleted while keys use it.** They store the shape, not the id. Task 8.

## Left out

- Gradients on outlines, shadows, text boxes and stickers: only text and solids have a gradient fill today.
- Remembering the gradient after switching to Color. Undo does it.
- Saved and addon curves in the transitions' Ease option: it stores an id, so a deleted curve would change the transition.
- Sharing saved curves between computers.
- A several-part curve cut exactly where it comes back to its start still becomes linear. Rare, and written in the README.
