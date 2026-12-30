# motion

In, Out and Loop: one choice makes a clip enter, leave or keep moving. This module holds the presets
and the commands that put them on clips; the movement itself is plain data on the clip
(`Clip.motion`), which `project` plays, so it plays without this module too. The Animation tab is where a
person does it.

- **Tier:** feature
- **Requires:** `project`, `animation` (finding and writing keys), `element` (a preset's options, whether
  a clip has `transform` and `composite`), `keyframe` (curves by id, the curve picker, opening its panel),
  `inspector` (the tab and its rows), `preview` (live motion, playing a part, a clip's picture), `timeline`
  (the selection), `media` and `fonts` (a clip's picture)
- **Contributes:** the fourteen built-in presets, to its own point; the inspector tab `motion` (Animation)
  with one bare section, `motion.tab`, which also shows with several clips; the control `motion-direction`
- **Points it owns:** `motionPresets` (id `motion.presets`, keyed by `id`), items made with
  `defineMotionPreset`: `id`, `name`, `category` ("move", "mask", "effect" or an addon's own), `parts`,
  `properties` and `defaults(format)` (its options), `duration`, `ease` (for In and for Out), `edge(options)`
  (the values an In or Out moves), `loop(options)` (those of a Loop), `still` (the moment its still
  picture shows, by part), `mix` and `reach` (redraws the picture; nothing calls them yet and no preset has them)
- **API** (`ctx.require(motionRef)`, `MotionApi`): `list(part?)`, `find(id)`, `optionsSchema(preset)`,
  `supported(state, clip)` (on a video track, with an element that takes `transform` and `composite`),
  `changed(state, clip, change)` (the clip's motion as `motion.set` would store it, saving nothing: what
  a slider passes to the preview as live `motion` while it moves, `{}` for none), `view` (what the tab shows:
  the part picked, whether the presets are open, their filter, the order), `playPart(clipIds, part, asked?)`
- **Not yet:** the marks on the timeline and on the canvas, masks and effects, turning a part into keyframes; `blur` is stored but not drawn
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

**The Animation tab** (`ui/MotionTab.tsx`) is about the selected clips that can have motion. On top the three
parts as pictures of the first clip; under them, for the one picked, either the presets (`PresetGrid`), the keys
card (`KeysCard`) or its name and actions (`PartHead`), and then the sections of `ui/sections.ts`: a new one is one
more entry. Rows are the inspector's (`OptionFields`, `ResetRow`, `FieldRow`), with a reset to the preset's own
value. With several clips the values are those of the first that has the part, "mixed" where they differ, and a
change writes only what was changed, on those that have the part. What parts are called, and what differs between
them, is `motionConfig.parts`.

- **Changes** (`ui/motion.edit.hook.ts`): sliders draw through `previewProps` and send one `motion.set` on
  release; Escape puts them back. Then the part plays once.
- **The question** (`ui/part.add.hook.ts`): adding a part (a preset, "Leave the same way") to a clip whose keys it
  meets asks first; swapping a preset doesn't. After Replace, a notice names the fields that kept their keys.
- **The keys card** (`logic/keyed.ts`): a part the clip doesn't have counts as made of keyframes when there are keys
  in its first or last half second (`keys.ends`), and for Stays between those two, not in the whole clip: an
  entrance made by hand isn't something it keeps doing. Only with one clip.
- **Playing a part** (`motion.play.ts`, `logic/run.ts`): from just before it to where the clip rests; an Out goes
  back to just before it starts, a Loop plays whole turns. A press, a pause, a seek (the playhead isn't where
  playing would have it), another page or composition ends it. It never starts over the user's own playback, where a
  transition plays instead, nor after a change with reduced motion.

**The pictures** (`logic/tile.ts`, `ui/tile.hook.ts`). A tile plays the preset's block on a sample clip through
`placedClip` and `clipPlacement`, so it can't move in another way than the clip will. Still, it shows faded steps
toward the rest, or the preset's `still` moment over the clip at rest. The tile is closer to the clip than the frame
is: short movements are drawn up to five times as far (`tile.closer`), so the Distance slider shows less in a tile
than on the canvas. `motion.picture.ts` takes the clip's picture once and again only when what it looks like changes
(not its motion, place or time): text, stickers and solids draw themselves on a small transparent canvas; a file or
a composition is one `captureAt` (`only`, `bare`), so it has the grade but not the masks, and what is transparent in
it shows the composition's background. Until it is there, the element's icon on its color.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Motion module: how clips enter, leave and keep moving (In, Out and Loop), from presets.
motion.change.ts  # Works out a clip's motion after a change, for `motion.set` and for a view that shows it live.
motion.commands.ts  # motionCommands: Every command the motion module registers. Also motionPart, setMotion, staggerMotion.
motion.config.ts  # The numbers and words of the motion module: the presets, the ranges of their options, the keys a part can meet, the Animation tab.
motion.guards.ts  # requireClips: The clips with these ids, each once, or `motion.clip_not_found` or `motion.unsupported`. Also requirePart, requireBlock, requirePreset, checkFields, invalidOptions.
motion.mcp.ts  # Agents animate clips with the same commands as the Animation tab.
motion.module.ts  # In, Out and Loop: the `motionPresets` point, the built-in moves, `motion.set`, `motion.stagger` and the Animation tab.
motion.picture.ts  # pictureTime: The moment a clip's picture is taken at: its middle, away from how it enters and leaves. Also takePicture.
motion.play.ts  # Plays a stretch of the user's preview once and leaves the playhead at its `rest`.
motion.points.ts  # motionPresets: Every In, Out and Loop preset (built-in and a plugin's). Also defineMotionPreset.
motion.ref.ts  # Handle of the motion module: pass it to `require` / `useModule`.
motion.registry.ts  # The presets of one kernel, from the `motionPresets` point, and what they make of a clip.
motion.types.ts  # Types: MotionPresetDefinition, Changes, MotionChange, StaggerOrder, KeptReason, MotionPresets, MotionApi, Block, +15.
motion.view.store.ts  # What the Animation tab shows, per kernel and never in history.
logic/
  block.ts  # The values a part moves, from its preset, its options and what is added to it.
  keyed.ts  # A part a clip doesn't have, whose place in the clip has keyframes: what the keys card shows.
  order.ts  # Clips one after another: the orders they start in, and the waits that makes.
  overlap.ts  # The keys of a clip that sit where a part of its motion plays, and the clip without them.
  run.ts  # What to play to see a part of some clips once.
  sides.ts  # A clip's motion with one part replaced, and how late a part can start.
  subject.ts  # subjectOf: A part of some clips as the tab's sections see it; undefined while none of them has it. Also growsOrTurns.
  tile.ts  # How a part shows in a tile: the clip's picture moved by `project`'s own functions, on a tile for a frame.
presets/
  loops.ts  # The loops: moves a clip repeats while it is there.
  moves.ts  # The In and Out moves.
  options.ts  # The options presets share: a direction, and factors shown in %.
ui/
  AddSection.tsx  # What is mixed into the movement: a switch each, with a slider while it is on.
  ClipStill.tsx  # What stands for the clip's picture while there is none: its element's icon on its color.
  DirectionControl.tsx  # Where the clip comes from or goes to: eight arrows around it (the `motion-direction` control).
  KeysCard.tsx  # A part the clip doesn't have but does with keyframes: its fields, and the way to their panel.
  KeysQuestion.tsx  # Asked before a part is added where there are keyframes: keep them, delete them, or don't add it.
  MotionTab.tsx  # The Animation tab: how the selected clips enter, stay and leave, and the settings of the one picked.
  MovementSection.tsx  # The preset's own options, and the point it grows from.
  OriginRow.tsx  # The point of the clip that stays in place while it grows or turns, as nine dots.
  PartHead.tsx  # The preset the part has, the way to another, and what can be done with it as a whole.
  PartNotes.tsx  # What else is going on where the part plays.
  PresetGrid.tsx  # The presets of a part to pick one from, under their filters, None first.
  PresetTile.tsx  # One preset as the clip would do it, with its name under it.
  SliderRow.tsx  # A number of the part: its name, a slider with its box, and its reset.
  StaggerSection.tsx  # The clips one after another: the time between them, and in which order.
  StoryCard.tsx  # One part of the clip's story: its picture doing it, what the part is and the preset it has.
  StoryCards.tsx  # Enters, Stays, Leaves: what the clips do now, and which of the three the tab is about.
  TilePicture.tsx  # The picture of a tile, ringed when it is the one that is on.
  TimeRow.tsx  # A time of the part, in seconds.
  TimingSection.tsx  # How fast it is and when it starts; the curve of an In or Out, the turns of a Loop.
  clips.hook.ts  # The clips the tab is about: the selected ones that can have motion, the panel's own when none is.
  focus.hook.ts  # Keeps the keyboard's place when the presets open or close: what was pressed is gone then, so the focus goes to the element marked `data-motion-next`…
  index.ts  # The Animation tab: one entry that draws its own bands, for clips with a picture that can move.
  motion.edit.hook.ts  # Changes a part of the clips that have it: sliders draw it live on every one of them and send one `motion.set` on release, and then the part plays onc…
  part.add.hook.ts  # Puts a preset on clips as a part, then plays it once.
  picture.hook.ts  # The clip's small picture for the tiles, taken once for the clip and again when what it looks like changes: the old one stays meanwhile.
  sections.ts  # The settings of a part, section by section.
  stagger.hook.ts  # Starts a part of the clips one after another: `input` draws it live, `commit` runs `motion.stagger`.
  tab.context.ts  # What the tab's own controls need and a property control isn't given: the part and the clip's picture.
  tile.hook.ts  # A part on a preview tile, done by the tab's clip: still until it is hovered or focused.
```

<!-- file-tree:end -->
