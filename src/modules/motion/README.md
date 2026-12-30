# motion

In, Out and Loop: one choice makes a clip enter, leave or keep moving. This module holds the presets
and the commands that put them on clips; the movement itself is plain data on the clip
(`Clip.motion`), which `project` plays, so it plays without this module too. No interface yet.

- **Tier:** feature
- **Requires:** `project`, `animation` (finding and writing keys), `element` (a preset's options, whether
  a clip has `transform` and `composite`), `keyframe` (curves by id)
- **Contributes:** the fourteen built-in presets, to its own point
- **Points it owns:** `motionPresets` (id `motion.presets`, keyed by `id`), items made with
  `defineMotionPreset`: `id`, `name`, `category` ("move", "mask", "effect" or an addon's own), `parts`,
  `properties` and `defaults(format)` (its options), `duration`, `ease` (for In and for Out), `edge(options)`
  (the values an In or Out moves), `loop(options)` (those of a Loop), `mix` and `reach` (redraws the
  picture; nothing calls them yet and no preset has them)
- **API** (`ctx.require(motionRef)`, `MotionApi`): `list(part?)`, `find(id)`, `optionsSchema(preset)`,
  `supported(state, clip)` (on a video track, with an element that takes `transform` and `composite`),
  `changed(state, clip, change)` (the clip's motion as `motion.set` would store it, saving nothing: what
  a slider passes to the preview as live `motion` while it moves, `{}` for none)
- **Not yet:** the Animation tab, the marks on the timeline, masks and effects, turning a part into
  keyframes; `blur` is stored but not drawn
- **Left out on purpose:** options for Turn and Blink, which would no longer close their turn or would only
  repeat what the Opacity field does

| Command          | MCP tool              | Notes                                                                                                                                                 |
| ---------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `motion.set`     | `motion_set`          | Adds, changes or removes one part on several clips. Returns `{ clips, overlaps, kept }`, `clips` being those that changed                             |
| `motion.stagger` | `motion_stagger`      | Writes only `delay`: `gap` × place in the `order` (`forward`, `backward`, `middle`, `random`), held to what fits. Clips without the part are left out |
|                  | `motion_list_presets` | Presets with the JSON schema of their options, defaults, length and curves                                                                            |

**Setting a part** (`motion.change.ts`). With `preset`, also the one it has, the part starts over with the
preset's defaults and keeps only its `delay`; without it, what is given changes the part that is there.
null takes `add`, one thing in it, `blur`, `origin`, `rest` or `times` away. `ease`, `add`, `blur` and
`origin` are for In and Out, `rest` and `times` for a Loop (`motion.wrong_part`). Options are stored whole,
defaults included, so they always match the stored `channels`. The right half of a cut Loop has a `delay` under
0 and counts the turns that are past: a new preset starts it at 0, a new `times` counts from the turn the clip
starts in (from the next one when the cut
fell in its rest), and another length or rest keeps it in the same turn (`carriedDelay`). A clip whose motion comes out the same isn't
written.

**Channels** (`logic/block.ts`, `channelsOf`) are written from the preset, its options and `add` together,
so changing one keeps the others. Channels of one field become one: scale and opacity multiply, the rest
adds up, inside `projectConfig.motion.ranges`. A preset that is opaque early (`by`: Pop, Spring, Spin) fades
all the way with Fade added: of the two, the slower one counts.

**A new part on a cut clip** (`logic/sides.ts`, `withPart`). A new preset, length or wait
(`motion.stagger` too), or removing the part, forgets what a split had cut off on that side; the other changes
keep the piece. When the other part is
a piece, it plays on exactly as before: its length is written as it played, and the new part is made shorter
to fit the room beside it. Where the piece takes the whole clip there is no room, so the new part is stored but
doesn't show.

**Keys that are there** (`logic/overlap.ts`). Motion adds up with keys. `overlaps` names the fields of
`motionConfig.keyPaths` with keys in the stretch the part plays in (In: from the clip's start to its end,
the wait included; Out: the same from the end; Loop: the whole clip), none on an edge where a transition plays instead. `keys: "replace"` deletes those: the
value stands still there at the one it has at the stretch's inner end (a Loop: the clip's end), and plays as
before outside it, with a key at that end where the curve is cut. With no keys left that value becomes the
static one. Two kinds of field keep their keys, since the rest would change, and `kept` names them with why: one whose keys
repeat outside the stretch (`repeats`), and one with a curve that can't be cut (Bounce, Elastic, Spring, Steps)
over its edge (`curve`).

**Presets** (`presets/`, numbers in `motion.config.ts`). x and y are shares of the frame. Slide goes one
whole frame at a distance of 100 %, so a clip that rests inside the frame, turned or not, is all out of it, in
all eight directions; one that sticks out of the frame, or is larger, may still show an edge. Drop is the same
from above. An In that swings on arrival (Overshoot, Spring, Bounce) leaves with Anticipate as an Out, the
others with Ease in. The waves of Float, Sway and Shake are quarter and half sines as beziers, within 0.03 % of
one.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Motion module: how clips enter, leave and keep moving (In, Out and Loop), from presets.
motion.change.ts  # Works out a clip's motion after a change, for `motion.set` and for a view that shows it live.
motion.commands.ts  # motionCommands: Every command the motion module registers. Also motionPart, setMotion, staggerMotion.
motion.config.ts  # The numbers of the motion module: the presets, the ranges of their options, and the keys a part can meet.
motion.guards.ts  # requireClips: The clips with these ids, each once, or `motion.clip_not_found` or `motion.unsupported`. Also requirePart, requireBlock, requirePreset, checkFields, invalidOptions.
motion.mcp.ts  # Agents animate clips with the same commands as the Animation tab.
motion.module.ts  # In, Out and Loop: the `motionPresets` point, the built-in moves, `motion.set` and `motion.stagger`.
motion.points.ts  # motionPresets: Every In, Out and Loop preset (built-in and a plugin's). Also defineMotionPreset.
motion.ref.ts  # Handle of the motion module: pass it to `require` / `useModule`.
motion.registry.ts  # The motion API of one kernel: presets from the `motionPresets` point.
motion.types.ts  # Types: MotionPresetDefinition, Changes, MotionChange, StaggerOrder, KeptReason, MotionApi.
logic/
  block.ts  # The values a part moves, from its preset, its options and what is added to it.
  order.ts  # The orders clips start in, one after another.
  overlap.ts  # The keys of a clip that sit where a part of its motion plays, and the clip without them.
  sides.ts  # A clip's motion with one part replaced, and how late a part can start.
presets/
  loops.ts  # The loops: moves a clip repeats while it is there.
  moves.ts  # The In and Out moves.
  options.ts  # The options presets share: a direction, and factors shown in %.
```

<!-- file-tree:end -->
