# text

Text over the video. The **Text** tab in the side rail adds a text at the playhead (a click on a
tile) or where the tile is dropped on the timeline. A text clip shows the words
"Text" in one default style (bold, white, soft shadow); it sits on a video track above the
pictures, is moved, trimmed, split and deleted like any clip, and is moved, scaled and rotated in
the preview with the transform tools. Selecting a text clip shows its panel, generated from the
text element: Content, Font, Fill, Outline, Background, Shadow, then Transform.

- **Tier:** feature
- **Requires:** `project`, `element` (the text element, `element.setProps`), `preview` (the
  playhead, live props), `timeline` (`addElement`, `CreateTiles`), `transform` (the
  shared group presets place, `useTakeCanvas` while words are typed), `fonts` (face checks against `knownFamilies()`, family list),
  `inspector` (`propertyControls`, `inspectorTabs`, `FieldRow`)
- **Contributes:** element `text`; prop type `text-animations`; controls `font-picker`, `font-weight`, `font-italic` (fields)
  and `preset-row` (command); panel `text.panel` (side, icon `Type`); preview overlay
  `text.editor` (in-place editing)
- **Points it owns:** —
- **API** (`TextApi`, `require(textRef)`): the kernel's drawer. `draw(ctx, props, env)` paints a text as the
  preview and exports do (`env.still`: as it rests); `overflow(props, env)` says how far past its box it can
  paint. Exports `textProperties`, `textPanelLayout`, `applyTextPreset`, `presetStyle`,
  `presetTransform`, `textLayout`, `isTextClip`, `normalizeTextStyle`, `defaultTextStyle`,
  `textStyleOf` (without the animations, so a subtitle style never picks them up); for text animations
  `playable`, `readAnimations`, `animationSpans`, `placesOf`, `displayText`, `wholeAnimations`, `joinedAnimations`, `textConfig`, the schemas
  (`textAnimationsSchema`, `textUnit`, `textOrder`, `textWhen`) and the types.
- **Keys:** the in-place editor places its box with `placedClip(state, clip, time)` at the playhead as the editor opens (on a path and in the middle of its motion too), so it sits on the text as drawn.
- **Fill:** `fill.paint` is a `#rrggbb` color or a gradient (`Paint`), one value that can be keyed. A gradient spans the text box. `fill.opacity` multiplies either one, and the fill's control shows it for both; in-place editing hides the canvas text with `fill: { opacity: 0 }`. Presets set a color and full opacity. The editor shows the gradient with `background-clip: text`.
- **Files:**
  - `text.config.ts`: `textConfig`, the module's numbers and defaults: a new text's look, the values'
    ranges, the font picker's sizes, what playing and drawing text animations need.
  - `text.element.ts`: `createTextElement(drawer)`, made in `setup` (`textProperties`: words, `font` (custom prop), size, weight,
    italic, letter and line spacing, align, uppercase, fill, outline, background, shadow, with the
    stored ranges and the sliders' ranges as `ui`, and `animations`, hidden); defaults `{ text: textConfig.defaults.words,
...defaultTextStyle(format), animations: [] }`; `normalize` = `checkExplicitFace` (`logic/faces.ts`: fails
    `text.weight_unavailable` / `text.italic_unavailable` when the patch itself names a face the
    family lacks) then `snapStyleToFamily`; supports `transform`; `picture: { fit: "none", size:
textLayout(…).box, overflow, draw }` of the drawer (a shadow or a moving piece can fall outside the box); `constant` while nothing in `animations` can be played; `split` by `splitAnimations`. A clip's `props` hold only what differs from the
    defaults. Only families in `fonts.knownFamilies()` are checked (never waits for the network).
  - `text.panel.ts`: `textPanelLayout`, every section in the contextual Text tab: Content (`text` + the `text.applyPreset` command as
    `preset-row`), Font (`font`, a row of weight / italic / uppercase, size, align, sub-section
    Spacing), then the fill, outline, background and shadow groups (their switch in the header).
  - `text.preset.command.ts`: `text.applyPreset` (`clipIds`, `preset`): per clip one nested
    `element.setProps` with the preset style, its face snapped to the family first, and, for the
    lower third, the `transform`. All clips in one undo step.
  - `text.schema.ts`: `textPresetId`, the preset names for `text.applyPreset`'s input.
  - Creating: the element's `create` entries for panel `text`: **Text** (default look),
    **Title** (the title preset), **Lower third** (the preset plus its transform). The Text tab
    shows them with the timeline's `CreateTiles`; the tiles run
    `timeline.addElement` (kind `text`), which puts the clip on the top video track with room or a
    new one, at the playhead or the drop point.
  - `logic/layout.ts`: `clipText`, `textStyleOf`, `defaultTextStyle`,
    `mergeTextStyle`, `textFont`, `displayText`, `textPadding`, `textLayout` (lines, box, positions
    from the box center; blank lines keep their height), `textBox`. Types (`TextStyle`,
    `TextProps`, …) are type aliases in `text.types.ts`.
  - Drawing and text animations: see [Text animations](#text-animations) and [Drawing](#drawing).
  - `logic/snap.ts`: `snapStyleToFamily` moves a style's weight/italic to the closest face its
    family has (`closestVariant`). `logic/presets.ts`: `presetStyle` / `presetTransform` (sizes are
    fractions of the short side). `logic/fontpick.ts`: `pickVariant` (keep the weight/italic if the
    family has it, else `closestVariant`), `availableWeights`, `hasItalic`. `FontList` takes its row window from `visibleWindow` in `@/ui`.
  - `text.guards.ts`: `isTextClip` (the kind check, `clip.kind === textConfig.kind`) and
    `normalizeTextStyle(style, env)`: a style as a text clip would store it (`snapStyleToFamily`,
    then `parsePatch` of the element's schema; no explicit-face check), for modules that keep text
    styles of their own.
  - `ui/controls/`: every field control honors `disabled`. `FontPickerControl` (the `FontPicker` popover, whose trigger is disabled with it; picking a family keeps the
    closest face and loads it), `FontWeightControl` (only the weights the family has),
    `FontItalicControl` (disabled when the family has no italic), `PresetRowControl` (one button per
    preset). `FontList` shows only the rows in view (fixed-height rows) with search; `FontRow` shows
    the source and a "Missing" note; the family button shows "Missing — showing Inter" while
    `fonts.status(...)` is `missing` (re-rendered by `fonts.onLoaded`).
  - `ui/TextPanel.tsx`: the tab: a heading and `CreateTiles panel="text"` (the **Text** tile is
    the plain add).
  - `ui/TextEditOverlay.tsx` / `ui/TextEditor.tsx`: **editing on the canvas.** Double-clicking the
    selected text in the frame (its first click selected it) opens a transparent `textarea` over it
    with the clip's font, size, color, alignment and spacing, scaled by clip scale x viewer zoom and
    rotated with the clip (placed from `textLayout` + `clipPlacement`, straight on the DOM, no
    renders while typing or zooming). While open, the canvas text is hidden with a live patch
    (`PreviewApi.previewProps` with `EDIT_HIDDEN_STYLE`: no fill, shadow, outline or background, and no animations;
    same size, so the box does not move) and the typed words are previewed; a clip in space is shown flat
    (`useTakeCanvas` with `flatFor`); a layer covers the
    frame so the transform tools see no pointer (the overlay is contributed after transform's, so
    it sits on top). Enter adds a line. Escape, blur or a click outside end the edit through
    `logic/editing.ts` `editCommitAction`: unchanged does nothing, blank reverts to the old words,
    else one `element.setProps` with `{ text }` (one undo step).
- **Presets:** `title`, `highlight`, `outline`, `pop`, `lower-third` (sizes are fractions of the
  frame's short side, stored as output px). **Lower third deviation:** the spec asks for a
  bottom-left safe area, but commands can't measure text (no DOM in the command layer or node
  tests), so the preset sets `align: "left"` and a transform of `x = -0.2*width`,
  `y = +0.32*height`. The text is therefore not exactly left-anchored.
- **Not yet:** animating chosen words only; styling single words (rich text); curved
  text; keys on the words or the font; auto captions; vertical alignment and wrapping boxes; exporting fonts with a
  project; an exact left-anchored Lower third.

| Command               | MCP tool               | Notes                                                                              |
| --------------------- | ---------------------- | ---------------------------------------------------------------------------------- |
| `timeline.addElement` | `timeline_add_element` | (owned by `timeline`) `{ kind: "text", props?, start?, duration?, trackId? }`      |
| `text.applyPreset`    | `text_apply_preset`    | `clipIds`, `preset`: `title`, `highlight`, `outline`, `pop`, `lower-third` (moves) |
| `element.setProps`    | `element_set_props`    | (owned by `element`) words and style: `{ text }`, `{ size, outline: { … } }`, …    |

## Text animations

A text's `animations` is a list in `clip.props`, empty by default, hidden in the panel and not keyable. The
`kinetic` module offers presets and changes it; this module says what an entry means, plays it and draws it,
so a text plays without `kinetic`. An entry that isn't as `textAnimationsSchema` says is ignored.

- **Entry:** `by` (letter, word, line, all), `when` (start, end, loop), `order`, `overlap`, `duration` (of the
  whole animation; a loop: one turn), `delay`, `channels`, optional `pivot`, `reveal`, `cursor`, `cut`. `x`, `y`
  and `spread` are in font sizes. Several play at once.
- **Units** (`UNITS`): spaces never count, nor those at the edges of a line or of the text, so the box a unit turns
  about is the same however finely the text is cut; a letter is a grapheme, and a word of a joining script (Arabic) is one
  letter.
- **Time** (`MOMENTS`, `animationSpans`): the last piece ends exactly at `duration`, whatever the words. Starts
  and ends that don't fit in the clip shrink alike.
- **Split:** each half looks as before; `cut` holds what is on the other side. A start with a cursor stays in the
  right half until its cursor is gone. Known limit: a text whose only entry by letter is a start that is over
  drops it from the right half, so joined letters ("fi") come back there.
- **Words cut or joined** (subtitle cues): `wholeAnimations` for a text cut in two, `joinedAnimations` for two made
  one. All play whole, without `cut`.
- **Nesting** (`planOf`, `posesAt`): the text is cut at the smallest unit any entry uses. Moves nest: all, line,
  word, letter, each about its unit's pivot. Entries with one unit and one pivot join into one move; with other
  pivots the first in the list is the outer one. `scale` and `opacity` multiply, the rest adds.
- **Places** (`piecesOf`, `placesIn`): each piece lies where the whole line puts it, measured with all that comes
  before it, so nothing jumps at rest. Stretches read from the right run backwards in their place, and the numbers
  in them forwards; a piece from inside one is painted with `ctx.direction = "rtl"`, so its signs are on the side
  they have in the line. A sign that ends or starts such a stretch (`שלום עולם!`) is a piece of its own
  (`cutAtStretches`), at the other end of it, where the canvas puts it: it has its word's place in the order and
  moves with it, but isn't part of the box its word turns about. A number runs forwards with the signs beside it (`50%`, `$50`); after
  Arabic letters those signs aren't part of it, as the canvas has it. Known limit: brackets around the first or the
  last words of such a stretch (`שלום (עולם)`, `(שלום) עולם`) can stand at its other end while pieces move, since
  webviews may differ on where they go.
- **Reveal:** `y` is in heights of the line's band (the line, at least 1.25 sizes). A piece is cut to it only while
  that entry moves it, and isn't drawn a whole band away. The band nests as moves do: it goes along with the units
  outside the revealing one.
- **Cursor** (`cursorAt`): stands after the last piece that is in, or in the first one's place. A start's shows
  from the clip's start to 1 s after its last letter, an end's from when it begins. It blinks every 0.53 s, steady
  while letters come or go; of those that show, the first in the list does. It goes along with the units around its
  letters, not with a letter that grows or turns.

## Drawing

`createTextDrawer` (`text.draw.ts`) makes the one drawer of a kernel, in `setup`.

- **At rest** (nothing to play, `env.still`, or every piece at rest and none by letter): the background box, then
  per line the shadow, the outline and the fill. The fill casts the shadow itself; an outline's is cast from a
  picture, as in pieces, because WebKitGTK casts none from `strokeText`.
- **In pieces** (`text.draw.pieces.ts`): per line the shadow, then all outlines, then all fills, so a letter never
  covers its neighbour. What casts the shadow (the outlines, else the fills) is painted on a scratch canvas with its
  moves and bands, and that picture is drawn off the canvas with its shadow sent back, so it is the shadow of the
  line at rest. Pieces fading in or out cast theirs apart, one per opacity, without what falls under themselves (`text.draw.shadow.ts`): it would show through and turn them grey. A see-through piece with an outline is blended on the same scratch canvas. Pieces at rest side by
  side are drawn as one.
- **A text with an entry by letter is drawn by letter for the whole clip:** fonts join some letters ("fi"), and
  switching when it comes to rest would show. Such a text has no joined shapes.
- The box is as opaque as the most arrived piece: by its opacity, and by its share of the way in while revealed.
- **Place:** at `env.placement`, scaled on each axis by the placed size over the natural one (so Stretch squashes
  letters, box and outline too) and mirrored by its flip; nothing at a width or height of 0. A font not loaded yet
  is drawn in Inter at the clip's scale.
- **Kept** (`createKept`): the pieces, units and orders of the last `textConfig.animations.kept` texts. The lines
  are still measured on every frame, as the size is: a font can bring more letters at any time, and only the
  widths tell.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Text module: text clips drawn over the video, added from the Text tab or by agents.
text.animation.types.ts  # Text animations: what a clip stores of them, and the shapes their timing works with.
text.commands.ts  # Every command the text module registers.
text.config.ts  # The numbers and defaults the text module works with: a new text's look, the ranges of its values, the font picker.
text.draw.cursor.ts  # Paints the typing cursor: a bar in the fill's paint.
text.draw.line.ts  # Painting words: their shadow, outline and fill, the same for a text at rest and for one in pieces.
text.draw.pieces.ts  # Draws a text whose pieces move: per line all shadows, then all outlines, then all fills.
text.draw.put.ts  # Paints each of some words where it moved to, cut to its bands, with `put`.
text.draw.scratch.ts  # The canvases words are painted on apart, and painting see-through words there so their outline doesn't show.
text.draw.shadow.ts  # The shadow of a line whose words are painted apart: cast from a picture of them, before any of them is painted.
text.draw.ts  # Draws text clips: as they rest, or in pieces while something plays on them.
text.draw.types.ts  # What drawing a text works with, inside this module.
text.element.ts  # createTextElement: Text over the video: words in a font, with fill, outline, background box and shadow. Also textProperties.
text.guards.ts  # isTextClip: Whether a clip is a text clip. Also normalizeTextStyle.
text.mcp.ts  # Text tools for agents, with the same rules as the Text tab.
text.module.ts  # Text over the video: the text element (its values, panel and drawing), the Text tab (add or drag a text onto the timeline: its `create` tiles), `text…
text.panel.ts  # The text clip's panel, in its Text tab: words and presets, font (with a Spacing sub-section), then fill, outline, background and shadow, each group's…
text.preset.command.ts  # Applies a ready-made look to text clips (and places them in the frame, for the lower third).
text.proptype.ts  # The `text-animations` prop type: the list of what moves a text.
text.ref.ts  # Handle of the text module: pass it to `require` / `useModule`.
text.schema.ts  # Names of the presets, for command inputs.
text.types.ts  # Types: TextApi, TextPresetId, TextAlign, TextFill, TextOutline, TextBackground, TextShadow, TextStyle, +5.
logic/
  animations.cursor.ts  # Where a text's typing cursor stands at a moment, and whether it is lit.
  animations.moments.ts  # MOMENTS: what each time to play at does.
  animations.pace.ts  # How the pieces of a text follow each other inside an animation.
  animations.pose.ts  # What the animations of a text make of each of its pieces at a moment.
  animations.schema.ts  # The schema of a text's animations, for the commands that set them, and those of a list that can be played.
  animations.split.ts  # What the halves of a split text clip keep of its animations.
  animations.time.ts  # When the animations of a text play: from the clip's start, shrunk when they don't fit in it.
  animations.whole.ts  # The animations of texts whose clips are cut or joined by their words.
  direction.ts  # Where the parts of a line are when some of it is read from the right.
  editing.ts  # editCommitAction: What ending an in-place edit does: nothing when the words did not change, a revert when they were emptied (a text clip never has blank words), else a… Also EDIT_HIDDEN_STYLE.
  faces.ts  # Fails when the patch itself asks for a weight or italic that the style's family doesn't have.
  fontpick.ts  # pickVariant: The face to use in `family` for what the text has now: the same face when it exists, else the closest. Also availableWeights, hasItalic.
  kept.ts  # Keeps the `most` things last asked for, so what didn't change isn't made again.
  layout.ts  # textLayout: Lays out a text: one entry per line (an empty line has width 0 but takes a full line), the box around them and each line's position from the box cent… Also clipText, defaultTextStyle, textStyleOf, mergeTextStyle, textFont, displayText, textPadding, textBox.
  matrix.ts  # Canvas transforms as numbers, so a piece's place is worked out once for all the times it is painted.
  pieces.plan.ts  # What a text in pieces keeps from frame to frame: its units, the orders over them and the bands of its lines.
  pieces.ts  # A layout cut into the pieces of a unit, in reading order: each lies where the whole line puts it.
  presets.ts  # presetStyle: The style fields a preset sets, in output pixels for `format` (fractions of its short side). Also presetTransform.
  reach.ts  # How far a text paints past its box: its shadow, and where its animations take its pieces.
  snap.ts  # The style with its weight and italic moved to the closest face its font family has.
  units.ts  # The units a text moves by: how each divides the words, and the places their pieces have in an order.
  weights.ts  # Each font weight as the panel and a keyframe row read it: "Regular 400".
ui/
  FontList.tsx  # Search box and a scrolling list that renders only the rows in view (fixed row height).
  FontPicker.tsx  # The family button (with a "Missing" note when its face could not load) and the searchable list it opens.
  FontRow.tsx  # One family: its name (in the app font until its face is loaded), its source, a missing note.
  TextEditOverlay.tsx  # In-place editing of a text clip's words on the preview.
  TextEditor.tsx  # A transparent textarea laid over a text clip, with its font, size, color, alignment and spacing, scaled by the clip scale and the viewer zoom and rot…
  TextPanel.tsx  # The Text tab: each tile adds a text with its look at the playhead on click, or where it is dropped on the timeline.
  index.ts  # What this folder exports.
  text.fonts.hook.ts  # useFamilies: Every family the picker offers; empty until the first read finishes (offline still resolves). Also useFontStatus.
  controls/
    FontItalicControl.tsx  # The `font-italic` control: an icon toggle, off and disabled when the family has no italic.
    FontPickerControl.tsx  # The `font-picker` control: the family button and its searchable list; keeps the closest face.
    FontWeightControl.tsx  # The `font-weight` control: only the weights the clip's family has (all while it is unknown).
    PresetRowControl.tsx  # The `preset-row` command control: one button per look, running `text.applyPreset`.
    controls.family.hook.ts  # The family of the clip's font in the offered list (undefined until the list loads, or when missing).
    index.ts  # Controls the text panel needs beyond the built-in ones.
```

<!-- file-tree:end -->
