# motion

In, Out and Loop: one choice makes a clip enter, leave or keep moving. This module holds the presets
and the commands that put them on clips; the movement itself is plain data on the clip
(`Clip.motion`), which `project` plays, so it plays without this module too. The Animation tab is where a
person does it.

- **Tier:** feature
- **Requires:** `project`, `animation` (finding and writing keys, what can be keyed), `element` (a preset's options, whether
  a clip has `transform`, `composite` and `space`), `keyframe` (curves by id, the curve picker, opening its panel),
  `inspector` (the tab and its rows), `preview` (live motion, playing a part, a clip's picture), `timeline`
  (the selection, dragging a length), `transform` (a press as a point of the frame, `pressHandle`, who works on the canvas, the size of a picture), `media` and `fonts` (a clip's picture),
  `transition` (its presets that work on one clip alone, the Glitch look)
- **Contributes:** the twenty-two presets of its own, to its own point; three `clipMixes` of `preview` (`motion.loop`,
  `motion.edge`, `motion.blur`); the inspector tab `motion` (Animation)
  with one bare section, `motion.tab`, which also shows with several clips; the control `motion-direction`; the
  `clipActions` badge `motion.marks` (Edit only) and the `previewOverlays` entry `motion.trail`
- **Points it owns:** `motionPresets` (id `motion.presets`, keyed by `id`), items made with
  `defineMotionPreset`: `id`, `name`, `category` ("move", "mask", "effect", "space" or an addon's own), `parts`,
  `properties` and `defaults(format)` (its options), `duration`, `ease` (for In and for Out), `edge(options)`
  (the values an In or Out moves), `loop(options)` (those of a Loop), `still` (the moment its still
  picture shows, by part), `mix` (redraws the picture, as a transition's does: `b` is the clip, `a` nothing, or
  the clip in a Loop), `reach(options, clip)` (how far it paints past the clip's bounds, in px of `clip`) and
  `idle(turn)` (when a Loop's leaves the clip as it is, so nothing is redrawn)
- **Shared with other animations** (`index.ts`): `pairOf` (an In's curve with its Out's), `swing` and `bump` (the waves of a loop, over any field), `faded` (the channel that fades), `joinRuns` (several clips' stretches to play once as one) and `motionConfig` (its `wave`, `play` and `tab`).
- **API** (`ctx.require(motionRef)`, `MotionApi`): `list(part?)`, `find(id)`, `optionsSchema(preset)`,
  `supported(state, clip)` (on a video track, with an element that takes `transform` and `composite`; a preset that turns, tilts or moves in depth also needs `space`, else `motion.unsupported`),
  `changed(state, clip, change)` (the clip's motion as `motion.set` would store it, saving nothing: what
  a slider passes to the preview as live `motion` while it moves, `{}` for none), `view` (what the tab shows:
  the part picked, whether the presets are open, their filter, the order, the last picture it took, the keys Convert made), `playPart(clipIds, part, asked?)`, `playRun(run, asked?)` (a `PartRun` stretch played once by the same rules),
  `blocked(state, clip, part)` (why a part can't become keyframes, a reason of `motionConfig.convert.reasons`) and
  `conversions(state, clips, part)` (for each clip the tracks, the motion left and the fields rewritten, as `motion.convert` stores them; saves nothing)

| Command          | MCP tool              | Notes                                                                                                                                                 |
| ---------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `motion.set`     | `motion_set`          | Adds, changes or removes one part on several clips. Returns `{ clips, overlaps, kept }`, `clips` being those that changed                             |
| `motion.stagger` | `motion_stagger`      | Writes only `delay`: `gap` × place in the `order` (`forward`, `backward`, `middle`, `random`), held to what fits. Clips without the part are left out |
| `motion.convert` | `motion_convert`      | Turns a part into keyframes that play the same. All the clips or none. Returns `{ clips, overlaps }`                                                  |
|                  | `motion_list_presets` | Presets with the JSON schema of their options, defaults, length and curves                                                                            |

**Setting a part** (`motion.change.ts`). With `preset`, also the one it has, the part starts over with the
preset's defaults and keeps only its `delay`; without it, what is given changes the part that is there.
null takes `add`, one thing in it, `blur`, `origin`, `rest` or `times` away; for `duration` and `ease` it is
the preset's own, each clip's its own. `ease`, `add`, `blur` and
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

**A hold** (a Freeze frame: `motion.held`) has no part here (`logic/held.ts`): no marks, no trail, None in the tab, and
`motion.set` without a preset finds no part. A preset starts fresh, taking away all it stood at; null only takes it away.

**Keys that are there** (`logic/overlap.ts`). Motion adds up with keys. `overlaps` names the fields of
`motionConfig.keyPaths` with keys in the stretch the part plays in (In: from the clip's start to its end,
the wait included; Out: the same from the end; Loop: the whole clip), none on an edge where a transition plays instead, nor for a part without channels. `keys: "replace"` deletes those: the
value stands still there at the one it has at the stretch's inner end (a Loop: the clip's end), and plays as
before outside it, with a key at that end where the curve is cut. With no keys left that value becomes the
static one. Two kinds of field keep their keys, since the rest would change, and `kept` names them with why: one whose keys
repeat outside the stretch (`repeats`), and one with a curve that can't be cut (Bounce, Elastic, Spring, Steps)
over its edge (`curve`).

**Convert to keyframes** (`logic/convert.ts`, numbers in `motionConfig.convert`). The part becomes keys on the clip and is gone:
nothing follows the clip's ends then. The picture is the same at any moment, not only on frames, within
`tolerance` of what can be seen.

- **How:** `goalOf` says what each value has to be at a time (the keys with the part, played by `project`), `stopsOf` where a
  curve changes (the part's ends, points and turns, the field's own keys), and `fitted` goes from stop to stop. It takes the first
  curve that shows the goal at every sample: none where the value stands still, the field's own, the part's own, each
  cut where it has to be (`splitEase`). Where both move, it makes a bezier that leaves and arrives at the goal's speed, and halves the way
  until one fits. So a field without keys gets the part's own curve between two keys, and one with keys as few new ones as
  play both. When no curve fits down to `least`, it is refused (`fast`): nothing off by more than the tolerance passes, but for
  what the value does in 1 µs. `writeSpan` with `simplify` isn't used: straight lines take many times the keys, and are no good to edit.
- **Values that stop at a limit** (opaque at `by`, an overshoot of an opacity) are cut where they reach it.
- **While the part hides the clip** (a wait, Leaves early) opacity is 0, on a key that holds. The other values don't matter there.
- **A Loop** on a field without keys is one turn, its rest included, that repeats (`logic/convert.loop.ts`), when the
  clip shows more than one, its count doesn't end in the clip and the speed has no ramp. Else its turns are written one by one.
- **A point it grows from** becomes keys on the position, which need the size of the picture (`pictureNow`, measured once per conversion, and again only where keys change what it draws). They are for that size:
  another text or file later grows from somewhere else.
- **A cut part** gets keys from the clip's edge on. A curve that can't be cut (Bounce, Elastic, Spring, Steps) keeps them outside the clip, as a split of keys does.
- **Keys that repeat** on a field it moves are written out over the clip, and don't repeat any more. A lap that starts over shows its last key's value on that
  key and starts 1 µs later, so the jump gets a key at each.
- **A key past the part** stays just as it was, one that jumps at once too.
- **The other of In and Out** keeps the time it plays at, written down where both had shrunk to fit.
- **Refused** (`motion.not_convertible`, with its `reason`): `drawn` (a `mix` or blur), `joined`, `held`, `missing` (its preset isn't here, so
  neither is what it may draw), `size`, `field`, `range` (Scale over 2000 %), `many` (over 2000 keys on a value)
  and `fast` (keys closer than whole µs can follow). The last three name the field, and all name the clip when there are several.
- **Known limit:** a key's time is whole µs of the clip's own time, so on a clip at 0.1x a very fast move is off by what it does in 5 µs.
  Differences within the tolerance of scale and rotation add up in px far from the pivot (up to about 1 px).

**Presets** (`presets/`, numbers in `motion.config.ts`). x and y are shares of the frame. Slide goes one
whole frame at a distance of 100 %, so a clip that rests inside the frame, turned or not, is all out of it, in
all eight directions; one that sticks out of the frame, or is larger, may still show an edge. Drop is the same
from above. An In that swings on arrival (Overshoot, Spring, Bounce) leaves with Anticipate as an Out, the
others with Ease in. The waves of Float, Sway and Shake are quarter and half sines as beziers, within 0.03 % of
one.

**3D** (`presets/turns.ts`, filter "3D"). Flip, Swing and Lean enter and leave; Sway 3D and Turntable loop. They add
`turn`, `tilt` and `depth` to the clip's own, so Sway 3D rocks around the turn the clip has. Turn above 0 brings
the right edge closer, tilt above 0 takes the top one away (Lean starts lying back), depth is a share of the
frame's height, above 0 farther. Turntable's 360° is one turn that repeats; as keys they go on turning past 360
and never back, unless the clip already had keys on its turn. Tiles and marks have no GPU: `drawCard` (`logic/draw.ts`) draws a turned picture in
`tile.strips` strips placed with `spacePlace`. A clip in space has no trail.

**Masks and effects** (`motion.mix.ts`, `motion.presets.ts`, `presets/effects.ts`). A preset with a `mix` redraws the
clip, after what its channels move: the box is where the clip lands. The engine calls it through `clipMixes`, so the
preview, captures, thumbnails and exports draw the same.

- **From transitions:** a preset of `transitionPresets` with `alone` is also a way to enter and leave, an addon's too,
  unless a motion preset has its id. Its options are its own but `ease`, since the part has a curve. The filter comes
  from its category (`motionConfig.transitions`). An Out is the In backwards: a wipe that comes in to the right goes
  back to the left. One that cuts in the middle
  (`alone.cuts`: Glitch, Pixelate) plays only the half that shows the clip, over the whole time: an In starts at once in full effect.
- **Of its own:** Blur, Flash, and Glitch as a Loop, which is the transition's look once a turn and costs nothing
  between its bursts (`idle`).
- **Order:** the Loop's, then the In's or Out's, then the blur added to that one. A Loop Glitch darkens what is
  see-through, so it can't come after a soft edge. The room it needs doesn't move that edge: masks and effects measure
  from the clip (`env.clip.box`), never from the canvas, and an addon's has to as well.
- **Cuts:** the noise comes from the preset's id, and time from the part or, in a Loop, from its turn, so a cut shows
  nothing. Two clips with the same preset therefore have the same noise. A Freeze frame stands
  at its moment.
- **Blur** (`logic/blur.ts`) is a Gaussian on the GPU, measured in shares of the clip's own shorter side
  (`env.clip`), so it is as strong at any angle. Without a GPU
  it is a small copy drawn large. The one added to a part goes by the furthest its curve has got
  (`logic/reached.ts`), so a swing doesn't bring it back.
- **The box** is the element's size plus how far it says it paints past it (`overflow`: a text's shadow).

**The Animation tab** (`ui/MotionTab.tsx`) is about the selected clips that can have motion. On top the three
parts as pictures of the first clip; under them, for the one picked, either the presets (`PresetGrid`), the keys
card (`KeysCard`) or its name and actions (`PartHead`), and then the sections of `ui/sections.ts`: a new one is one
more entry. Rows are the inspector's (`OptionFields`, `ResetRow`, `FieldRow`), with a reset to the preset's own
value. With several clips the values are those of the first that has the part, "mixed" where they differ, and a
change writes only what was changed, on those that have the part. What parts are called, and what differs between
them, is `motionConfig.parts`.

- **Changes** (`ui/motion.edit.hook.ts`, on `inspector`'s `useClipsLive`): sliders draw through `previewProps` and send one `motion.set` on
  release; Escape puts them back. Then the part plays once. What is dragged belongs to the clips and presets it began
  on: when an edit from elsewhere takes the row, the preset or the clip away, it is dropped and never saved.
- **Resets:** a row goes back to what its preset gives, each clip to its own; the Reset on top starts the part over,
  its wait too with one clip; with several the waits stay, since they belong to One after another. "Leave the same way" takes the curve along only when it isn't the preset's own, which has a pair for
  the other side.
- **One after another** shows the order that gives the clips' waits as they are, the one last used first.
- **Too short a clip:** a note says how long the part really plays.
- **The question** (`ui/part.add.hook.ts`): a change that makes a clip's keys meet movement they
  didn't (a preset, "Leave the same way", Size switched on over a mask) asks first; swapping one movement for another
  doesn't, nor does a part that moves nothing, like a mask alone. After Replace, a notice names the fields that kept their keys.
- **Convert to keyframes** (`ui/ConvertButton.tsx`, `ui/convert.hook.ts`) is at the end of the tab, off with the reason
  for a part that can't. It asks only when keys that are there will be rewritten, in the same dialog with other words
  (`KeysQuestion`'s table).
- **The keys card** (`logic/keyed.ts`): a part the clip doesn't have counts as made of keyframes when there are keys
  in its first or last half second (`keys.ends`), and for Stays between those two, not in the whole clip: an
  entrance made by hand isn't something it keeps doing. Only with one clip. The keys Convert made (`view.made`, in this session) count for the part they were,
  wherever they are, and also with several clips when all were converted.
- **Playing a part** (`motion.play.ts`, `logic/run.ts`): from just before it to where the clip rests; an Out goes
  back to just before it starts, a Loop plays whole turns. A press, a pause, a seek (`PlaybackClock.onSeek`),
  another page or composition ends it, and so does the end of the user's loop region, at the clip's rest. It never starts over the user's own playback, where a
  transition plays instead, nor after a change with reduced motion.

**The pictures** (`logic/tile.ts`, `ui/tile.hook.ts`). A tile plays the preset's block on a sample clip through
`placedClip` and `clipPlacement`, so it can't move in another way than the clip will. Still, it shows faded steps
toward the rest, or the preset's `still` moment over the clip at rest. A mask or an effect is drawn by its own `mix`,
through `preview`'s `ClipMixer` and without a GPU, half way while still. The tile is closer to the clip than the frame
is: short movements are drawn up to five times as far (`tile.closer`), so the Distance slider shows less in a tile
than on the canvas. `motion.picture.ts` takes the clip's picture once and again only when what it looks like changes
(not its motion, place or time): text, stickers and solids draw themselves on a small transparent canvas; a file or
a composition is one `captureAt` (`only`, `bare`), so it has the grade but not the masks, and what is transparent in
it shows the composition's background. Until it is there, the element's icon on its color. A font or a
sticker that takes longer than `picture.limit` is drawn as it can be, and again once it comes. The last one is in
`view.picture`, where the marks and the trail find it (`ui/taken.hook.ts`): neither ever takes one.

**The marks on the timeline** (`ui/MotionMarks.tsx`, `logic/marks.ts`), under the clip's name, on every clip with
motion at least `marks.minWidth` wide: the wait hatched, In and Out shaded with their curve, or as up to three still
pictures on the selected clip when the tab has taken its picture, and a Loop as a wave with its turns, rest and
count (one turn drawn, as a pattern). A piece of a cut part shows as much as the clip has of it. A part a
transition replaces is dimmed, says so and has no line. All places are CSS variables on one element (`markVars`), in
px, so a zoom renders neither part, a trim doesn't stretch them and a drag writes them by hand. They sit under the other badges (`-z-10`).

- **The white line** at a part's end, on a selected or hovered clip, drags its length (`ui/mark.drag.hook.ts`): live
  on the timeline and in the picture, one `motion.set` on release, Escape puts it back. It stays inside the trim
  handles. The press selects the clip and picks the part in the tab. It stops at the shortest the tab's Speed
  slider takes; where the two parts shrink to fit, it stores
  the longer length that puts the line under the pointer (`lengthTo`), up to the slider's longest or the clip's length. Nothing plays after it, unlike in the tab: the
  playhead stays where the person works. The line of a cut piece starts from where it is and makes the part whole,
  as any new length does. None where the end isn't in the clip.

**The trail on the canvas** (`ui/MotionTrail.tsx`, `logic/trail.ts`): with one clip picked, the Animation tab open
and an In or Out that moves, grows or turns it, three faded steps toward its rest and a dotted line, and a red dot
at the far end when the preset has an option with the control `motion-direction`. DOM only, so never in a capture or
an export, and painted by hand. Hidden while it plays, while something works on the canvas
(`transform`'s `canvasTaken`: words being typed, a mask or a path being drawn, a drag of the clip) and where a
transition plays instead. The steps go through
`placedClip` and `clipPlacement`, evenly along the way, about the place the part rests at: the clip's keys and path
don't bend them. A far place outside the frame shortens the way, dot and steps, to what is inside.

- **The dot** (`ui/DirectionDot.tsx`) turns to the preset's direction nearest to the pointer, by where each would
  take the clip; the release is one `motion.set` and the part plays, as with the tab's arrows. The arrow keys turn it
  too. Only the dot takes presses, and a handle of the clip's box under it keeps its own. Deselecting the clip ends the
  drag.

## Left out and open

- **Left out on purpose:** In, Out and Loop by word or letter (they will play the same presets on each piece), presets
  saved by the user, sound that fades with In and Out, motion on a caption's words, turning masks into mask keys, motion
  blur. Turn and Blink have no options, which would no longer close their turn or would only repeat what the Opacity
  field does.
- **Open:** every clip with the same preset has the same noise; a Loop Glitch darkens the clip's own soft shadows; a
  Wipe can show thin slices at its very ends; while it plays, the layers are read twice on each tick.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Motion module: how clips enter, leave and keep moving (In, Out and Loop), from presets.
motion.change.ts  # Works out a clip's motion after a change, for `motion.set` and for a view that shows it live.
motion.commands.ts  # motionPart: Which part of a clip's motion, as the commands and tools name it. Also setMotion, staggerMotion.
motion.config.ts  # The numbers and words of the motion module: the presets, the ranges of their options, the keys a part can meet, the Animation tab.
motion.convert.command.ts  # Turns a part of clips into keyframes that play the same.
motion.convert.types.ts  # Types: ConvertReason, Conversion, MotionConverter, PictureNow, MotionValues, Goal, Stop, Move, +4.
motion.guards.ts  # requireClips: The clips with these ids, each once, or `motion.clip_not_found` or `motion.unsupported`. Also notInSpace, requirePart, requireBlock, requirePreset, checkFields, invalidOptions, notConvertible, aboutClip.
motion.marks.types.ts  # Types: EdgeDepth, EdgeSide, LoopWave, Way, Trail.
motion.mcp.ts  # Agents animate clips with the same commands as the Animation tab.
motion.mix.ts  # What redraws a clip for its motion: the mixes of its presets and the blur added to them, for `clipMixes`.
motion.module.ts  # In, Out and Loop: the `motionPresets` point, the built-in presets, what redraws clips for them, the commands, the Animation tab, and what shows on th…
motion.picture.ts  # pictureTime: The moment a clip's picture is taken at: its middle, away from how it enters and leaves. Also looksSame, pictureOf, pictureNow, takePictures.
motion.play.ts  # Plays a stretch of the user's preview once and leaves the playhead at its `rest`.
motion.points.ts  # motionPresets: Every In, Out and Loop preset (built-in and a plugin's). Also defineMotionPreset.
motion.presets.ts  # Every preset: the module's own and an addon's, and the transitions that work on one clip alone.
motion.ref.ts  # Handle of the motion module: pass it to `require` / `useModule`.
motion.registry.ts  # The presets of one kernel, from the `motionPresets` point and the transitions, and what they make of a clip.
motion.tab.types.ts  # Types: PartChange, MotionSubject, MotionRowProps, MotionSectionProps, MotionEdit, MotionSection, KeyedField, KeysAnswers, +2.
motion.testing.ts  # A kernel with the motion module and clips to move, for its tests.
motion.types.ts  # Types: MotionPresetDefinition, MotionChange, StaggerOrder, KeptReason, MotionPresets, MotionApi, PlayingEdge, Block, +10.
motion.view.store.ts  # What the Animation tab shows, per kernel and never in history.
logic/
  block.ts  # The values a part moves, from its preset, its options and what is added to it.
  blur.ts  # Drawing a clip blurred, for the Blur preset and for the blur added to any other.
  convert.course.ts  # The course of one field while a part plays, and the stops where its curves change.
  convert.curves.ts  # The curves that move a field while a part plays: the part's own, and those of the field's keys.
  convert.fit.ts  # Finds the curves from key to key that play a field's course: those it has where they fit, else new ones.
  convert.goal.ts  # What a clip's values have to be for its keys to play what a part of its motion does.
  convert.loop.ts  # A Loop as a few keys that repeat, where every turn it shows is the same.
  convert.track.ts  # A field's course as a key track: the keys it had outside the part, and new ones where the part plays.
  convert.ts  # A part of a clip's motion as keys on the clip that play the same.
  draw.ts  # drawPlaced: Draws a clip's picture where `clipPlacement` puts it, this opaque. Also drawCard, drawMixed.
  held.ts  # A clip without a motion that only stands still (a Freeze frame's): there is no part of it to show or change, and a new one starts fresh.
  keyed.ts  # A part a clip doesn't have, whose place in the clip has keyframes: what the keys card shows.
  marks.ts  # Where the marks of a clip's motion sit on the timeline, and what they draw.
  names.ts  # What the questions about keyframes call clips and fields.
  order.ts  # Clips one after another: the orders they start in, and the waits that makes.
  overlap.ts  # The keys of a clip that sit where a part of its motion plays, and the clip without them.
  reached.ts  # How far an In or Out has got at its furthest, for what must not come back when its curve swings.
  run.ts  # What to play to see a part of some clips once.
  sides.ts  # A clip's motion with one part replaced, and how late a part can start.
  subject.ts  # subjectOf: A part of some clips as the tab's sections see it; undefined while none of them has it. Also growsOrTurns, hasOwnEase, shortenedTo, shownSeconds.
  tile.ts  # How a part shows in a tile: the clip's picture moved by `project`'s own functions, on a tile for a frame.
  trail.ts  # A part of a clip as the canvas shows it: its steps, and the directions its far end can be turned to.
presets/
  effects.ts  # What redraws the clip in ways no transition does: Blur and Flash to enter and leave, Glitch while it stays.
  loops.ts  # The loops: moves a clip repeats while it is there.
  moves.ts  # The In and Out moves.
  options.ts  # What presets share: a direction, factors shown in %, the shapes of a move and a loop, and the curves of an In and its Out.
  turns.ts  # The 3D presets: a clip turns, leans or goes round like a card.
ui/
  AddSection.tsx  # What is mixed into the movement: a switch each, with a slider while it is on.
  ClipStill.tsx  # What stands for the clip's picture while there is none: its element's icon on its color.
  ConvertButton.tsx  # Turns the part into keyframes, or says why it can't.
  DirectionControl.tsx  # Where the clip comes from or goes to: eight arrows around it (the `motion-direction` control).
  DirectionDot.tsx  # The red dot at the far end of a part whose preset has a direction: a drag turns it to the nearest of the preset's, live, and the release is one `moti…
  EdgeGrip.tsx  # The white line where a part ends, to drag how long it takes; none when that end was cut off with the rest.
  EdgeMark.tsx  # How a clip enters or leaves, over it on the timeline: the wait hatched, and the part as still pictures of the clip when it is selected and there is a…
  KeysCard.tsx  # A part the clips don't have but do with keyframes: its fields, and the way to their panel.
  KeysQuestion.tsx  # Asked before a change meets keyframes that are there: what to do with them, or nothing at all.
  LoopMark.tsx  # How a clip keeps moving, as a thin wave along its bottom: one swing for each turn, flat while it rests, before the first and after the last.
  MarkStills.tsx  # A part as a few still pictures of the clip on its way, side by side.
  MotionMarks.tsx  # Over a clip on the timeline: how it enters, stays and leaves.
  MotionTab.tsx  # The Animation tab: how the selected clips enter, stay and leave, and the settings of the one picked.
  MotionTrail.tsx  # Over the preview frame, while the Animation tab is open on one clip and an In or Out that moves it: the way it comes or goes (`PartTrail`).
  MovementSection.tsx  # The preset's own options, and the point it grows from.
  OriginRow.tsx  # The point of the clip that stays in place while it grows or turns, as nine dots.
  PartHead.tsx  # The preset the part has, the way to another, and what can be done with it as a whole.
  PartNotes.tsx  # What else is going on where the part plays.
  PartTrail.tsx  # An In or Out over the frame: faded steps of the clip toward its rest, a dotted line along its way and, when the preset has a direction, the dot that…
  PresetGrid.tsx  # The presets of a part to pick one from, under their filters, None first.
  PresetTile.tsx  # One preset as the clip would do it, with its name under it.
  StaggerSection.tsx  # The clips one after another: the time between them, and in which order.
  StoryCard.tsx  # One part of the clip's story: its picture doing it, what the part is and the preset it has.
  StoryCards.tsx  # Enters, Stays, Leaves: what the clips do now, and which of the three the tab is about.
  TilePicture.tsx  # The picture of a tile.
  TimeRow.tsx  # A time of the part, in seconds.
  TimingSection.tsx  # How fast it is and when it starts; the curve of an In or Out, the turns of a Loop.
  clips.hook.ts  # The clips the tab is about: the selected ones that can have motion, the panel's own when none is.
  convert.hook.ts  # Turns the part of the clips that have it into keyframes; `asked` holds the question first when it rewrites some that are there.
  focus.hook.ts  # Keeps the keyboard's place when the presets open or close or a part becomes keyframes (`made`): what was pressed is gone then, so the focus goes to t…
  index.ts  # The Animation tab: one entry that draws its own bands, for clips with a picture that can move.
  mark.drag.hook.ts  # Drags how long a clip's In or Out takes.
  motion.edit.hook.ts  # Changes a part of the clips that have it: sliders draw it live on every one of them and send one `motion.set` on release, and then the part plays onc…
  part.add.hook.ts  # Puts a preset on clips as a part, or something that moves on the part they have, then plays it once.
  picture.hook.ts  # The clip's small picture for the tiles, taken once for the clip and again when what it looks like changes: the old one stays meanwhile.
  sections.ts  # The settings of a part, section by section.
  stagger.hook.ts  # Starts a part of the clips one after another: `input` draws it live, `commit` runs `motion.stagger`.
  tab.context.ts  # What the tab's own controls need and a property control isn't given: the part and the clip's picture.
  taken.hook.ts  # The picture the tab took of this clip, while the clip still looks like it.
  tile.hook.ts  # A part on a preview tile, done by the tab's clip: still until it is hovered or focused.
```

<!-- file-tree:end -->
