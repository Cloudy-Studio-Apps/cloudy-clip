# kinetic

Text animations: one choice makes the words of a text clip move by letter, word, line or whole, as it
starts, as it ends or all along, several at once. This module holds the ready-made ones and the commands
that put them on clips. What it stores is plain data on the text (`props.animations`), which `text`
draws, so it plays without this module too.

- **Tier:** feature
- **Requires:** `project`, `text` (the data, its schema and timing), `motion` (curve pairs, loop waves,
  playing once), `keyframe` (curves by id)
- **Contributes:** fourteen presets to its own point
- **Points it owns:** `textAnimationPresets` (id `kinetic.presets`, keyed by `id`), items made with
  `defineTextAnimation`: `id`, `name`, `by`, `order`, `overlap`, `each` (one piece's time; a loop: one
  turn), `reveal`, `cursor`, `pivot`, `edge` (`channels`, `ease` for in and out, `endOrder`) and `loop`
  (`channels`, `rest`)
- **API** (`ctx.require(kineticRef)`, `KineticApi`): `list(when?)`, `find(id)`, `supported(clip)` (a
  text clip), `playOnce(clipIds, animationId)`
- **Files:** `kinetic.change.ts` is the one rule of what a change makes of a list, for the commands and
  for a live preview; `logic/make.ts` fills a preset in for a clip
- **Not yet:** the section in the Animation tab

| Command          | MCP tool               | Notes                                                                       |
| ---------------- | ---------------------- | --------------------------------------------------------------------------- |
| `kinetic.add`    | `kinetic_add`          | One animation on several clips, one id. Returns `{ animationId, clips }`    |
| `kinetic.change` | `kinetic_change`       | Another `preset` or `when` starts it over. Returns `{ clips }` that changed |
| `kinetic.remove` | `kinetic_remove`       | Those of `animationIds`, or all. Returns `{ clips }`                        |
|                  | `kinetic_list_presets` | Presets with when they can play, their defaults and curves                  |

## File tree

<!-- file-tree:start (pnpm docs:tree) -->
<!-- file-tree:end -->
