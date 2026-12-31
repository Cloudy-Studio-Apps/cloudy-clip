# transition

Transitions between clips. A transition is a junction of the `transition` kind: it sits on the cut
between two adjacent clips of a video track, overlaps them (0.5 s by default) and mixes their
pictures with a preset (a look: dissolve, wipe, glitch…). This module holds the kind, the presets
point and the command to apply one. The 33 built-in tiles (20 presets and 13 variants) are in
`presets/`; the Transitions tab (`ui/`) lists them.

- **Tier:** feature
- **Requires:** `project`, `element`, `junction`, `timeline` (selection, `cutTarget`, `previewCut`), `inspector` (the
  `propertyControls` point, `FieldRow`, `FieldControlProps`)
- **Contributes:** the `transition` kind (to `junctionKinds`), the `transition-options` value type
  (to `propTypes`), the `transition-preset` and `transition-options` controls (to
  `propertyControls`), panel `transition.panel` (side, icon `Blend`), the command and tools below
- **Points it owns** (`transition.points.ts`): `transitionPresets` (id `transition.presets`, keyed
  by `id`), items made with `defineTransitionPreset`: `id`, `name`, `category`, `family?`,
  `properties` (the options), `defaults(format)`, `mix`, optional `thumbnail`, optional `alone` (see Alone). `variantOf(base, id,
name, overrides)` makes a variant of a preset.
- **Exports for other modules:** `glitchPreset` (its look, for a Loop) and `ghostCanvas` (a mix's scratch canvas).
- **API:** `TransitionApi` (`transition.options.ts`): `find(id)`, `list()`, `optionsSchema(preset)`.
- **Files:**
  - `transition.types.ts`: `TransitionPresetDefinition`, `TransitionProps`, `TransitionApi`, and the
    `transition-options` entry of `CustomProps`/`CustomValues`.
  - `transition.kind.ts`: the kind. Overlap: default 0.5 s, minimum one frame, maximum half the
    shorter clip. Values `{ preset, options }` (stored minimal). `normalize` fails with
    `transition.unknown_preset` for an unregistered preset, parses `options` with the preset's
    schema (`transition.invalid_options`), and drops the old options when the preset changes and the same change gives no
    `options` (it compares `env.previous.preset` with the new one, and checks `env.patch`). `mix` calls the preset with its resolved
    options; the chip shows the preset's `family`, else its name.
  - `transition.options.ts`: the `transition-options` prop type and the API.
  - `transition.apply.command.ts`: `transition.apply`.
  - `transition.mcp.ts`: the tools.
  - `presets/`: one file per routine, with its variants: `fade`, `crossDissolve`, `dissolve` (seeded
    block mask), `wipe`, `clock`, `iris` (circle), `split`, `push`, `slide`, `zoom`, `spin`, `shake`,
    `glare`, `blink`, `leak` (light leak), `woosh` (a whip pan squeezed and stretched through scratch
    canvases), `pixelate`, `luma` (luma fade, GPU), `ripple` (GPU), `glitch` (slice offsets and a
    red/blue split). `presets.ts` lists them all as `builtInPresets`, in tab order, contributed by the
    module. Masks are drawn into canvas `b` with `destination-in` (in place when `b` is a canvas, else
    into a temporary canvas); no pixel reads and no `ctx.filter`. Shared helpers:
    - `presets.props.ts`: the `ease`, `intensity` and `softness` options (`easeProp()`, `intensityProp()`,
      `softnessProp()`).
    - `presets.mask.ts`: `maskableSurface`, `revealThrough`, `drawDissolve`, `drawOnly`, `areaOf`.
    - `presets.cache.ts`: scratch canvases per owner (`ghostCanvas`, `blurCanvas`, `dissolveCanvas`).
    - `presets.blur.ts`: `drawBlurred` (the GPU blur, with the 2D fallback through `withoutGpu`) and
      `drawStacked`.
    - `presets.camera.ts`: `drawMoved`, a picture scaled, turned and moved, with mirrored edges.
  - `logic/`: `easing.ts`, `noise.ts` (block masks, seeded through `hashSeed` of `@/core`), `grid.ts` (the block grid of the
    dissolve), `color.ts`, `direction.ts` (`isVertical`, `directionOffset`: where push, slide and
    woosh draw a picture for a `left`/`right`/`up`/`down` move), `gpu.ts` (GPU passes for presets:
    zoom, spin and directional blur, luma key, ripple and mix; `drawGpu` draws a run over the canvas), `categories.ts` (the tab's sections),
    `preview.ts` (`previewOnCut`).
  - `ui/`: `TransitionsPanel` (one section per category, ordered by `logic/categories.ts`),
    `PresetTile` (a `TileButton` of `@/ui`; click: `transition.apply` on the selected junction, else the cut after the
    selected video clip, else a "Select a clip or a cut first" notice; press-and-drag through
    `preset.gesture.ts`: a DOM ghost that gives way, near a cut of a video track, to
    `timeline.previewCut` with what `logic/preview.ts` works out (`previewOnCut`: the duration,
    whether it fits, and how far each clip would move), `transition.apply { leftClipId, rightClipId }` on release over a cut,
    nothing elsewhere), `thumbnail.hook.ts` and `thumbnail.draw.ts` (the preset's
    `thumbnail ?? mix` over two token-colored sample pictures on a `PreviewTile` of `@/ui`: a still
    frame, and a loop only while the tile is hovered or focused; the hook's own picture canvases are
    redrawn every frame because mask presets draw into `b`). Sizes and times in `transition.config.ts`.
  - `ui/controls.ts`, `TransitionPresetControl` (a select of the registered presets for the
    kind's `preset`, committed as `{ preset }`; the kind drops the old options) and
    `TransitionOptionsControl` (the chosen preset's options, drawn by `inspector`'s `OptionFields`;
    every change is committed as the whole `{ options }` through the `live` it was given).
- **Applying:** drag a preset onto a cut, or click it to use the selected cut or junction, or the
  cut at the end of the selected clip. On a cut that already has a transition this replaces its
  preset and keeps the duration.
- **Silent:** transitions are picture only, like CapCut's. Sound on a cut would be its own junction
  kind.
- **Not yet:** a transition's own sound (that would be its own junction kind; see Silent).
- **Left out on purpose:** presets saved by the user (they need a home, app settings or project, and a design of their own), layer effects, optical-flow morphs, page peel and lit 3D flips, bundled overlay videos (light leaks are generated), velocity edits (those are speed ramps and markers).

## Presets

The tiles, in the order of `presets/presets.ts`. The Transitions tab groups them by category. A
variant's look is its base's look with the change named in it.

| Category | ID               | Name           | Look                                                                                      |
| -------- | ---------------- | -------------- | ----------------------------------------------------------------------------------------- |
| basic    | `fade`           | Fade           | a fades to a colour (black by default) at the cut, then b fades in                        |
| basic    | `dip-white`      | Dip to white   | Fade, through white                                                                       |
| basic    | `cross-dissolve` | Cross dissolve | a blends smoothly into b                                                                  |
| basic    | `dissolve`       | Dissolve       | b appears in random blocks; grain sets their size                                         |
| basic    | `wipe`           | Left to right  | b wipes in across the frame through a soft edge                                           |
| basic    | `wipe-down`      | Top to bottom  | Left to right, moving down                                                                |
| basic    | `clock`          | Clock wipe     | b is revealed by a hand sweeping round from 12 o'clock                                    |
| basic    | `iris-open`      | Circle open    | a circle grows from the centre and reveals b                                              |
| basic    | `iris-close`     | Circle close   | a circle shrinks over b and hides a                                                       |
| basic    | `split-h`        | Split          | barn doors: b opens from a centred band, or closes in from the edges                      |
| basic    | `split-v`        | Split vertical | Split, with the doors moving vertically                                                   |
| motion   | `push-left`      | Push left      | a and b slide across together, b arriving from the opposite edge; GPU motion blur         |
| motion   | `push-right`     | Push right     | Push left, moving right                                                                   |
| motion   | `push-up`        | Push up        | Push left, moving up                                                                      |
| motion   | `push-down`      | Push down      | Push left, moving down                                                                    |
| motion   | `slide-left`     | Slide left     | a stays still while b slides in over it                                                   |
| motion   | `slide-up`       | Slide up       | Slide left, moving up                                                                     |
| camera   | `zoom-in`        | Zoom in        | a pushes in to the centre, then b settles from the same scale; GPU radial blur at the cut |
| camera   | `zoom-out`       | Zoom out       | Zoom in, pulling out                                                                      |
| camera   | `spin`           | Spin           | a turns a quarter turn about the centre, then b turns back upright; GPU blur at the cut   |
| camera   | `spin-ccw`       | Spin left      | Spin, turning counter-clockwise                                                           |
| camera   | `shake`          | Shake          | the picture jolts in random jumps, blurred along the last one; GPU blur                   |
| light    | `glare`          | Glare          | a bright flash and a diagonal streak hide the cut                                         |
| light    | `blink`          | Blink          | two lids close over a and open on b                                                       |
| light    | `light-leak`     | Light leak     | a dissolves into b under drifting coloured glows that peak at the cut                     |
| light    | `film-burn`      | Film burn      | Light leak in orange, at full intensity                                                   |
| blur     | `woosh`          | Woosh          | a whip pan: the pair flies across fast, blurred along its travel                          |
| blur     | `woosh-up`       | Woosh up       | Woosh, moving up                                                                          |
| distort  | `pixelate`       | Pixelate       | a turns into big blocks, cuts to b at the middle, and b sharpens again                    |
| distort  | `luma-fade`      | Luma fade      | b appears through a's brightness, dark areas first; GPU, else a cross dissolve            |
| distort  | `ripple`         | Ripple         | rings bend both pictures while a dissolves into b; GPU, else a scaled dissolve            |
| glitch   | `glitch`         | Glitch         | seeded horizontal slices shift, with a red/blue split at the cut                          |
| glitch   | `rgb-split`      | RGB split      | Glitch with no slices, only the colour split                                              |

### Variants and family

A routine that has variants names its `family` (Circle, Light leak, Push, Slide, Split, Spin,
Wipe, Zoom). Variants are made with `variantOf`: the base's options with the variant's overrides,
and the same `family`, so the chip names the routine ("Push") and not the direction. A preset with
no family gives its name to its variants (Fade, Woosh, Glitch). There are 13 variants: Dip to white,
Top to bottom, Circle close, Split vertical, Push right, Push up, Push down, Slide up, Zoom out,
Spin left, Film burn, Woosh up and RGB split.

### Shared options

Most presets take some of these, named the same way wherever they appear:

- **Ease** (`ease`): one of the keyframe ease presets, the shape of the progress. Presets read it
  with `eased`; a few ease presets overshoot, so the ones that need 0..1 clamp it. Push
  and Slide don't: with Spring, as with Overshoot and Elastic, they show past the end.
- **Direction**: the way the motion goes (`left`, `right`, `up`, `down`, `in`/`out`, `cw`/`ccw`,
  `horizontal`/`vertical`, `dark`/`light`).
- **Intensity** (0..1): how strong the effect is (a blur, a jolt, a glow, a block size).
- **Softness** (0..1): how wide the feathered edge of a mask or wipe is.
- **Color**: the colour of a fade, glare or glow.

Dissolve has `grain`, glitch has `slices` and split has `mode` (open or close) on top of these.

Dissolve's blocks are laid out in output px, and whether one shows comes from its own column and row (`blockMask`), so a
preview of any size has the blocks of the export. On one clip alone they are laid out for its size at a scale of 1 and
grow with it, so there are as many across it while it grows.

### Alone

A preset with `alone` (`{ name?, cuts?, reach? }`; `cuts` for one that cuts in the middle) also works on one clip coming out of nothing: the `motion` module lists it
as a way to enter and to leave. Its `mix` gets a clear `a` and, as `b`, a clip that may be transparent, on a canvas the
size of that clip plus what `reach(clip)` says it paints past it; `env.clip` has the clip's own size, and where it is on
a canvas that can have more room around it, for a Loop: such a preset measures from there (`areaOf`). Marked: `dissolve` (Blocks), `wipe`, `clock`, `iris-open`, `split-h`, `pixelate`,
`ripple`, `glitch`. Not marked: those that paint a color or a light over the whole frame, and those a move already does.
Variants aren't listed; their base has the option. Pixelate draws the picture as it is over an area with a side under
1 px (`transitionConfig.pixelate`), a clip shrunk to almost nothing.

### GPU

Zoom, spin, shake and push blur their motion on the GPU, and luma fade and ripple are drawn with GPU
passes (in `logic/gpu.ts`). A mix sees the GPU as `env.gpu` (`MixGpu`), and when it is absent calls
`env.withoutGpu()` and draws the plainer 2D look. Each blur takes 16 taps; each pixel starts its
walk at a fraction of one step from interleaved gradient noise on its position, so the steps show
as fine grain rather than bands at export size, and the same frame always renders the same. Taps
and mixes are weighted by alpha (the runner's inputs are not premultiplied), so a transparent
clip such as text or a sticker gets no dark halo.

- **Live preview** without WebGL2: the plainer look is drawn (no blur; luma fade shows a cross
  dissolve, ripple a cross dissolve with a slight scale). `drawBlurred` draws the unblurred scene
  straight over the tracks below and never clears them. The preview shows a notice once per
  session: "Some transitions and animations need the graphics card; they show a simpler look for now."
- **Export and captures** without the GPU: the frame fails with `GpuUnavailable` and the export
  stops with an error. It never writes the plainer look, and the presets do not catch GPU errors.
- **Thumbnails** (the Transitions tab) have no GPU and always draw 2D, so their tiles show the plain
  look.

### Edges

Zoom, spin and shake move or turn the picture, which would leave its edges empty. `drawMoved`
(`presets.camera.ts`) fills them with mirrored tiles: the picture is drawn with its eight flipped
neighbours under the same transform, so the frame is always covered. That suits full-frame
footage. On a clip that doesn't fill the frame (text, a sticker, picture-in-picture), mirrored
copies of it can show while zooming out or spinning; that is a known limit.

## Commands and tools

| Command / tool                          | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `transition.apply` / `transition_apply` | Input `{ preset, options?, duration? }` and the cut: `junctionId`, or `clipId` (the cut after it), or `leftClipId` + `rightClipId`, or `trackId` + `at`. Adds a transition, or on a cut that has one changes its preset (old options dropped, duration kept unless given). One undo step. Returns the junction. Errors: `transition.unknown_preset`, `transition.invalid_options`, `junction.no_cut`, `junction.track_kind`, `junction.exists`, `junction.invalid_duration`, `junction.overlap`. |
| `transition_list_presets`               | Read-only: every preset's id, name, category, options JSON schema and defaults. Agents see all 33 tiles here, variants included.                                                                                                                                                                                                                                                                                                                                                                 |

Changing a transition's duration or options uses `junction.set` (`junction_set`).

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Transition module: the `transition` junction kind and its presets (looks), applied to the cut between two clips from the Transitions tab or by agents.
transition.apply.command.ts  # Applies a transition preset to a cut between two adjacent clips of a video track: adds a transition (0.5 s overlap by default), or, when the cut alre…
transition.commands.ts  # Every command the transition module registers.
transition.config.ts  # The numbers the transition module works with.
transition.kind.ts  # The `transition` junction kind: two clips of a video track overlap while a preset mixes their pictures.
transition.mcp.ts  # Agents apply transitions with the same command as the Transitions tab.
transition.module.ts  # Transitions: the `transition` junction kind, the `transitionPresets` point, the `transition-options` value type, the `transition-preset` and `transit…
transition.options.ts  # transitionOptionsType: The `transition-options` prop type: the options of the chosen preset (checked by the kind, which knows the preset). Also createTransitionApi.
transition.points.ts  # transitionPresets: Every transition preset (built-in and a plugin's). Also defineTransitionPreset, variantOf.
transition.ref.ts  # Handle of the transition module: pass it to `require` / `useModule`.
transition.types.ts  # Types: TransitionPresetDefinition, TransitionAlone, TransitionProps, TransitionApi, PresetGestureHandlers, SampleColors, BlockGrid, Scratch.
logic/
  categories.ts  # orderCategories: Groups presets into sections: Basic, Motion, Camera, Light, Blur, Distort, Glitch, Overlay, then other categories by name. Also PresetSection.
  color.ts  # `#rrggbb` (or `#rgb`) as `rgba(...)` with `alpha`; unparsable input becomes white.
  direction.ts  # directionOffset: Where a picture sits after moving `amount` frames (1 is one whole frame) the way `direction` goes (`left`, `right`, `up`, `down`; anything else is `l… Also isVertical.
  easing.ts  # easeInOutCubic: Cubic ease-in-out of `t` in 0..1. Also easeInOutQuint, clamp01, bump, eased.
  gpu.ts  # drawGpu: Runs `passes` over `sources` at `ctx.canvas`'s size and draws the result over the whole canvas (identity transform). Also zoomBlurPass, spinBlurPass, directionalBlurPass, lumaKeyPass, ripplePass, mixPass.
  grid.ts  # The blocks over an area, in px, that Dissolve shows one by one.
  noise.ts  # One threshold in [0, 1) per block of a grid, row by row.
  preview.ts  # What applying a transition to a cut would do, without doing it: the overlap it would have and whether the cut can take it, and how far each clip woul…
presets/
  blink.ts  # WebKitGTK spike not run; two lid rects with a gradient edge over a or b (ruling R1).
  clock.ts  # WebKitGTK spike not run; b clipped to a pie path, a slice at half alpha beside it for the soft edge (ruling R1).
  crossDissolve.ts  # a, then b over it with an eased alpha.
  dissolve.ts  # b is revealed through a seeded block mask whose threshold is the progress.
  fade.ts  # a fades to a color by the middle, then the color fades to b.
  glare.ts  # A cut at the middle under a radial flash and a diagonal streak, both added with `lighter`.
  glitch.ts  # WebKitGTK spike not run; uses red/blue lighter channel split and seeded slice offsets without ctx.filter (ruling R1).
  iris.ts  # WebKitGTK spike not run; b through a radial-gradient mask with destination-in (ruling R1).
  leak.ts  # WebKitGTK spike not run; a cross dissolve under three drifting radial gradients added with lighter (ruling R1).
  luma.ts  # WebKitGTK spike not run; a GPU pass reveals b through a's luma, a cross dissolve without a GPU (ruling R1).
  pixelate.ts  # WebKitGTK spike not run; the cut picture drawn into a small scratch canvas and scaled back up unsmoothed (ruling R1).
  presets.blur.ts  # drawBlurred: Draws `scene` over `ctx` blurred by `pass` (which reads source `-1`, the scene): the scene goes into a cleared scratch canvas, which the GPU blurs on… Also drawStacked.
  presets.cache.ts  # ghostCanvas: A 2D canvas of this size owned by `owner`, resized only when the size changes; null if unavailable. Also blurCanvas, dissolveCanvas.
  presets.camera.ts  # Draws `source` full-frame, scaled by `scale` and turned by `angle` radians about the center, then moved by (`dx`, `dy`).
  presets.mask.ts  # areaOf: What a mix measures its edge or its blocks from: the clip it redraws alone, whose canvas can have room around it for a Loop, or the whole canvas unde… Also maskableSurface, revealThrough, drawDissolve, drawOnly.
  presets.props.ts  # easeProp: The "Ease" option: one of the keyframe ease presets. Also intensityProp, softnessProp.
  presets.ts  # The built-in transition presets, each routine followed by its variants, in the order the Transitions tab lists them.
  push.ts  # WebKitGTK spike not run; a and b side by side in a scratch canvas, blurred along the move by a GPU pass (ruling R1).
  ripple.ts  # WebKitGTK spike not run; both pictures rippled by GPU passes and cross dissolved in a third (ruling R1).
  shake.ts  # WebKitGTK spike not run; the cut picture jolted in a scratch canvas, blurred along the jolt by a GPU pass (ruling R1).
  slide.ts  # WebKitGTK spike not run; a drawn still, b drawn shifted over it with drawImage (ruling R1).
  spin.ts  # WebKitGTK spike not run; the cut picture turned about the center in a scratch canvas, blurred round by a GPU pass (ruling R1).
  split.ts  # WebKitGTK spike not run; b through a symmetric linear-gradient band with destination-in (ruling R1).
  wipe.ts  # b over a through a moving linear-gradient mask.
  woosh.ts  # WebKitGTK spike not run; blurs by shrinking and stretching through scratch canvases, without ctx.filter (ruling R1).
  zoom.ts  # WebKitGTK spike not run; the cut picture scaled about the center in a scratch canvas, radially blurred by a GPU pass (ruling R1).
ui/
  PresetTile.tsx  # One preset: its thumbnail (it plays while hovered or focused) and name.
  TransitionOptionsControl.tsx  # The `transition-options` control: the chosen preset's own options.
  TransitionPresetControl.tsx  # The `transition-preset` control: a select of the registered presets, committed at once.
  TransitionsPanel.tsx  # The Transitions tab: every preset by category.
  controls.ts  # The inspector controls a transition's panel needs: the preset picker and the preset's options.
  index.ts  # What this folder exports.
  preset.gesture.ts  # Tracks a press on a preset tile: a click calls `onClick`; a drag shows a ghost labelled `label` under the pointer (plain DOM, no React renders), hand…
  thumbnail.draw.ts  # sampleColors: Colors of the sample pictures. Also drawSample.
  thumbnail.hook.ts  # A preset's thumbnail on a preview tile.
```

<!-- file-tree:end -->
