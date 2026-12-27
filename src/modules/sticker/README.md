# sticker

Stickers: pictures the user drops on the timeline from the Stickers tab, in packs, with topics that
cut across packs and optional variations.

- **Tier:** feature
- **Requires:** `project`, `element`, `preview`, `timeline`, `transform`, `inspector`
- **Contributes:** panel `sticker.panel` (side); element `sticker`; prop type, control and section layout `sticker-variation`
- **Points it owns** (`sticker.points.ts`): `stickerPacks` (packs, by `id`), `stickerStyles` (an
  option added to an axis of a pack another module owns)
- **API** (`StickerApi`): `packs`, `topics`, `load`, `isLoaded`, `hasFailed`, `find`, `axes`, `artOf`, `search`,
  `onLoaded`, `recents`
- **Files:**
  - `sticker.library.ts`: the catalog of one kernel. A pack's list loads once; a loader that fails
    notifies the user and isn't kept, so the next look tries again.
  - `logic/art.ts`: `mergeAxes` (a pack's axes plus what styles add), `resolveArt` (an option whose
    style is gone falls back to the default). `logic/search.ts`, `logic/recents.ts`.
  - `sticker.store.ts`: recently used stickers, in `localStorage`, across projects.
  - `sticker.element.ts`: `createStickerElement(library, art)`. A clip stores `pack`, `sticker` and
    `variation`, never the art. A clip of a removed pack or sticker stays put, draws a dashed
    placeholder and never holds the frame; `ready` says no only while a list or image loads.
  - `sticker.art.ts`: decoded art per kernel. Images are rasterized at the size they show at, in
    powers of two, again only when larger, at most 64 kept.
  - `sticker.lottie.ts`: animated art, `lottie-web`'s light canvas build, imported on first use. It
    never plays: each draw seeks to the clip's time, looped, so paused, scrubbing, capture and a
    hidden window all show the exact frame, and one player serves any number of clips.
  - `logic/size.ts`: the longer side is `STICKER_SHARE` (0.3) of the frame's short side.

  - `ui/`: `StickersPanel` (the tab, its view is local state), `StickerHome` (recently used, pack
    covers), `StickerDrawer` (topics, installed packs), `StickerListView` + `StickerGrid` (a full
    grid; only the rows in view are drawn, `sticker.window.hook.ts`).
  - `ui/VariationControl.tsx`: one row per axis with two options or more, swatches when they have
    them. The section is left out for a sticker with nothing to choose.
- **Not yet:** Fluent's Color and 3D styles and other emoji groups, skin tones, Noto's animated
  emoji (each a future plugin; they need a plugin loader so they can stay optional), GIFs, an online
  catalog, the user's own stickers.

A plugin adds a pack with `contribute(stickerPacks, defineStickerPack({ id, name, order, stickers }))`.
A sticker needs only `id`, `label` and `art`. To add a style to a pack it doesn't own, without
repeating its stickers:

```ts
contribute(
  stickerStyles,
  defineStickerStyle({
    pack: "fluent",
    axis: "style",
    option: { id: "color", label: "Color" },
    art: (sticker) => ({ type: "image", url: colorUrl(sticker.id) }),
  }),
);
```

The inspector shows an axis once it has two options, in the contextual Sticker tab (with a note when a sticker has none). If the plugin goes, clips using its option
fall back to the default. Animated art is Lottie JSON with `type: "lottie"` and a `thumbnail`.

| Command       | MCP tool             | Notes                                                                                                                                                   |
| ------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sticker.add` | `sticker_add`        | `pack`, `sticker`, optional `variation`, `start`, `duration`, `trackId`. `sticker.unknown_pack`, `unknown_sticker`, `invalid_variation`                 |
| —             | `sticker_list_packs` | packs with counts and credits, topics                                                                                                                   |
| —             | `sticker_search`     | `text`, `topic`, `pack`, `limit` (50): `sticker.unknown_pack` / `sticker.unknown_topic` for an unknown id; stickers, whether animated, their variations |

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Sticker module: stickers in packs, with topics and optional variations.
sticker.add.command.ts  # Puts a sticker on the timeline.
sticker.art.ts  # Decoded art of one kernel.
sticker.commands.ts  # The sticker module's commands.
sticker.draw.ts  # Draws a sticker at `env.placement`, or a placeholder when it has no picture to show.
sticker.element.ts  # The sticker element of one kernel.
sticker.guards.ts  # Refuses an axis the sticker doesn't have, or an option its axis doesn't offer.
sticker.library.ts  # The catalog of one kernel.
sticker.lottie.ts  # Loads a Lottie file for drawing frame by frame.
sticker.mcp.ts  # Agents add stickers with the same command as the Stickers tab, and find them with these.
sticker.module.ts  # Stickers: packs from the `stickerPacks` point, styles from `stickerStyles`.
sticker.options.ts  # The `sticker-variation` prop type: the chosen option of each of a sticker's axes.
sticker.points.ts  # stickerPacks: Every sticker pack (built-in and a plugin's). Also stickerStyles, defineStickerPack, defineStickerStyle, STICKER_TOPICS.
sticker.ref.ts  # Handle of the sticker module: pass it to `require` / `useModule`.
sticker.store.ts  # RECENT_STICKERS_KEY: Where the list is saved between sessions. Also createStickerRecents.
sticker.types.ts  # Types: StickerVariation, StickerArt, StickerTopic, StickerOption, StickerAxis, StickerDefinition, StickerPackDefinition, StickerStyleDefinition, +12.
logic/
  art.ts  # resolveArt: The picture for a variation: every axis gets its chosen option, or its default when the option isn't there (its plugin was removed). Also mergeAxes.
  picture.ts  # What a tile shows for a sticker: its thumbnail, or its art when that is a picture.
  recents.ts  # MAX_RECENT_STICKERS: Stickers kept in the "Recently used" row. Also pushRecent.
  search.ts  # The stickers matching every field of `query`, in the order given.
  size.ts  # stickerSize: A sticker's natural size in output pixels, the same look in any format. Also STICKER_SHARE.
  svg.ts  # SVG markup as a URL an image can load.
packs/
  editing/
    editing.art.ts  # The shapes of the Editing pack: things that point something out on video.
    editing.pack.ts  # Editing: arrows, marks and empty bubbles for pointing things out on video.
  fluent/
    fluent.pack.ts  # Fluent Emoji, in the Flat style.
    LICENSE
    fluent.list.json
    art/
      169 .svg files
  seal/
    seal.art.ts  # Colors and sizes the seal art shares.
    seal.face.ts  # A "foca watona" sticker with the given expression, as SVG markup.
    seal.pack.ts  # Cloudy Seal: the "foca watona" mascot from Cloudy Canvas.
    seal.parts.ts  # SEAL_EYE_LEFT: Eye positions on the head. Also SEAL_EYE_RIGHT, SEAL_EYES, SEAL_MOUTHS.
    seal.props.ts  # Props and effects drawn around the seal's head.
    seal.shapes.ts  # heartPath: A heart centered on (x, y), about `s` units from its center to its sides. Also heart, sparkle, drop.
    anim/
      5 .json files
      5 .svg files
ui/
  PackCover.tsx  # A pack: four of its stickers, its name and how many it has.
  StickerDrawer.tsx  # Slides over the panel: every topic, and every installed pack with how many stickers it has.
  StickerGrid.tsx  # Every sticker of a list in four columns.
  StickerHome.tsx  # What the tab opens on: the recently used stickers, then a cover for each pack.
  StickerListView.tsx  # A pack, a topic or search results as a full grid, with a way back.
  StickerTile.tsx  # One sticker: its picture, a mark when it moves.
  StickersPanel.tsx  # The Stickers tab: recently used and pack covers; the drawer lists topics and installed packs; picking one, or typing in the search box, shows a full…
  VariationControl.tsx  # The `sticker-variation` control: one row per axis worth choosing on.
  VariationSection.tsx  # The `sticker-variation` section: says so when a sticker has nothing to choose.
  controls.ts  # stickerControls: The inspector control of a sticker's variations. Also stickerSections.
  index.ts  # What this folder exports.
  sticker.add.hook.ts  # The press of a sticker tile: a click adds the sticker at the playhead, a drag drops it on the timeline (on the lane under the pointer when it may sit…
  sticker.axes.hook.ts  # The axes of a sticker worth choosing on: those with two options or more.
  sticker.list.hook.ts  # The stickers matching a query.
  sticker.recents.hook.ts  # The recently used stickers still in a pack, loading the packs they come from.
  sticker.window.hook.ts  # Which rows of a scrolling grid of square tiles are in view, plus one above and below.
```

<!-- file-tree:end -->
