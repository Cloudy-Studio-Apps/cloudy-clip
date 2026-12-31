# kinetic

Text animations: one choice makes the words of a text clip move by letter, word, line or whole, as it
starts, as it ends or all along, several at once. This module holds the ready-made ones and the commands
that put them on clips; a person does it in the Text animations section of the Animation tab. What it stores is plain data on the text (`props.animations`), which `text`
draws, so it plays without this module too.

- **Tier:** feature
- **Requires:** `project`, `text` (the data, its schema and timing, drawing the tiles), `motion` (curve
  pairs, loop waves, playing once, the Animation tab), `keyframe` (curves by id, the curve picker),
  `inspector` (the section and its rows, live edits over several clips), `preview` (drawing while a slider moves), `timeline` (the
  selection), `element` (a clip's resolved style), `fonts` (the tiles' faces)
- **Contributes:** fourteen presets to its own point; the `inspectorSections` entry `kinetic.section`
  (tab `motion`, above the clip's own motion, also with several clips)
- **Points it owns:** `textAnimationPresets` (id `kinetic.presets`, keyed by `id`), items made with
  `defineTextAnimation`: `id`, `name`, `by`, `order`, `overlap`, `each` (one piece's time; a loop: one
  turn), `reveal`, `cursor`, `pivot`, `edge` (`channels`, `ease` for in and out, `endOrder`) and `loop`
  (`channels`, `rest`)
- **Not yet:** choosing which values an animation moves, or which words; blur and color; a moment in the
  middle of a clip; saving presets of your own
- **API** (`ctx.require(kineticRef)`, `KineticApi`): `list(when?)`, `find(id)`, `supported(clip)` (a
  text clip), `playOnce(clipIds, animationId)`
- **Files:** `kinetic.change.ts` is the one rule of what a change makes of a list, for the commands and
  for a live preview (a stored entry that can't be read isn't listed, and the next change drops it); `logic/make.ts` fills a preset in for a clip; `logic/rows.ts` is the one table of
  the panel's rows, which `ui/AnimationRows.tsx` draws by their control

| Command          | MCP tool               | Notes                                                                       |
| ---------------- | ---------------------- | --------------------------------------------------------------------------- |
| `kinetic.add`    | `kinetic_add`          | One animation on several clips, one id. Returns `{ animationId, clips }`    |
| `kinetic.change` | `kinetic_change`       | Another `preset` or `when` starts it over. Returns `{ clips }` that changed |
| `kinetic.remove` | `kinetic_remove`       | Those of `animationIds`, or all. Returns `{ clips }`                        |
|                  | `kinetic_list_presets` | Presets with when they can play, their defaults and curves                  |

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Kinetic module: ready-made text animations by letter, word, line or whole, several on one text.
kinetic.change.ts  # Works out a clip's animations after a change, for the commands and for a view that shows it live.
kinetic.commands.ts  # addAnimation: Puts a text animation on text clips. Also changeAnimation, removeAnimations.
kinetic.config.ts  # The numbers and words of the kinetic module: each preset's values, the length of a new animation, labels.
kinetic.guards.ts  # The failures of the kinetic commands.
kinetic.mcp.ts  # Agents animate text with the same commands as the panel.
kinetic.module.ts  # Text animations: the `textAnimationPresets` point, the built-in presets, the commands and the section of the Animation tab.
kinetic.points.ts  # textAnimationPresets: Every text animation preset (built-in and a plugin's). Also defineTextAnimation.
kinetic.ref.ts  # Handle of the kinetic module: pass it to `require` / `useModule`.
kinetic.registry.ts  # The presets of one kernel, from the `textAnimationPresets` point, and what plays an animation once.
kinetic.types.ts  # Text animation presets, the module's API and what a change of a text's animations asks for.
logic/
  make.ts  # A preset as an animation of a clip, and how long a new one is.
  rows.ts  # The rows of an animation's settings: when each shows, and how it reads, writes and resets.
  run.ts  # What to play to see one animation of some clips once.
  shared.ts  # The animations that several text clips have in common.
  status.ts  # Whether a row's value differs between clips, and from the preset's own.
  tile.ts  # What a tile of Add shows: the time of its animation, and whether its words are dark.
presets/
  edges.ts  # The ready-made starts and ends.
  loops.ts  # The ready-made loops.
  options.ts  # What the presets are built from: a start and end, and a loop.
ui/
  AddAnimation.tsx  # The Add button and the panel of tiles it opens.
  AddPicker.tsx  # Start, End or Loop, and a tile for each animation that can play then.
  AnimationItem.tsx  # One animation: its name, what it moves by and when, its switch and bin, and its rows while open.
  AnimationRows.tsx  # The settings of one animation, a row for each entry of `ANIMATION_ROWS` it shows.
  AnimationTile.tsx  # One preset on a sample word in the clip's style, with its name under it.
  ChoiceRow.tsx  # A row that picks one of a few values.
  FeelRow.tsx  # The curve of each piece.
  KineticSection.tsx  # The text animations of the picked clips: the list, one open at a time, and Add.
  NumberRow.tsx  # A row with a slider: it draws live, and writes on release.
  index.ts  # The text animations of the Animation tab, for one text clip or several.
  kinetic.edit.hook.ts  # Changes an animation on the clips that have it: a slider draws live on every one of them and sends one `kinetic.change` on release, and then it plays…
  tile.hook.ts  # A preset on a preview tile, drawn by the text module in the clip's style: still until hovered or focused.
```

<!-- file-tree:end -->
