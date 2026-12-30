# UI kit

The design system of Cloudy Clip: tokens and small, stateless React components that the shell
and every module use, so the editor looks like one product and like the rest of the Cloudy
Studio family (Cloudy Canvas). Not a module: it holds no state and registers nothing.

Import it only through `@/ui` (enforced by ESLint).

## Tokens

- `styles/tokens.css`: the palette (ice, seal, blush, sand) and the semantic tokens of Cloudy
  Dark, the default. Other themes change these values at runtime (`src/modules/theme`), so
  components use tokens and never read a theme. `--warning` (`text-warning`, `bg-warning`) is the
  amber for things that need a look (changed, unsure); every theme that sets colors sets it too.
- `styles/base.css`: page defaults, focus ring, thin square scrollbars (`data-scroll="wide"` for
  the timeline).
- `src/index.css` maps them to Tailwind. Tailwind's default colors and radii are reset, so only
  design-system values exist: `bg-surface`, `text-muted-foreground`, `border-border`,
  `rounded-xs` … `rounded-lg` (2–8px), `text-2xs` … `text-md` (10–14px), `text-display`, `shadow-frame`.

Shape is sharp by design: nothing above 8px, and only avatars, switch and slider thumbs and EQ points are round.
Type scale is `text-2xs`…`text-md` (10–14px), plus `text-display` for the wordmark. UI fonts are Shantell
Sans (`font-hand`, for titles, tabs and buttons), Atkinson Hyperlegible and Courier Prime (bundled with
Fontsource, so they work offline). Inter and JetBrains Mono stay bundled for text clips. The look follows
`docs/prototype/designs/b-mesa-de-noche.html`. Icons come from `lucide-react`.

Red (`mark`) marks what you touched: the playhead, the selected clip, active tabs, changed values.
Anything merely on uses `on`, blue pencil.

## Components

| Export                                              | Use                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                                            | Text button, `primary` (one per area) or `secondary`, `sm`/`md`                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `IconButton`                                        | Icon-only, `label` is tooltip + aria label, `tip` (`{ text?, keys? }`) makes the tooltip rich (`Tooltip`; `label` is then its name, without the shortcut), `active` for toggles, `solid` for play; `tone` `mark` (record), `on` (a switch drawn on in `--on`, no fill) or `mark-filled` (recording) keeps its colour on hover; `busy`: disabled while something runs, not dimmed                                                                                                                          |
| `SegmentedControl`                                  | Mutually exclusive choices (aspect ratio, page tabs); an option can have an `icon` and a divider before it (`divided`); an option can be `disabled` on its own (dimmed, not clickable)                                                                                                                                                                                                                                                                                                                    |
| `ToolbarButton`, `ToolbarSeparator`                 | Compact icon + label actions (timeline toolbar)                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `ProgressBar`                                       | Thin determinate bar (proxy encoding)                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `EmptyState`                                        | The seal's "nothing here yet" panel                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `Waveform`                                          | Decorative audio waveform (`tileWidth` repeats it), colored with `text-*`                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `Dialog`                                            | Modal panel over a dim backdrop, `footer` for its buttons, `size="wide"` for side-by-side content, takes focus while open and returns it on close, closes on Escape or an outside press (Escape closes a popover or menu over it first)                                                                                                                                                                                                                                                                   |
| `ContextMenu`                                       | Right-click menu around its child, kept inside the window; `items` of `MenuItem`, or a function of where the click landed; Tab goes into it, Shift+Tab from its end, and closing it gives the focus back; Escape closes it and doesn't reach `window` listeners; a press outside closes it and still reaches what is under it, after `onPressOutside(event)`, where the owner can mark it (`preventDefault`); `gap` keeps it that far under the press, or over it where there is no room                  |
| `MenuList`                                          | The entries of a menu: `icon` before the label, `shortcut` on the right, `hint` as a small second line (why an entry is off), `items` opens a submenu (to the left, or higher, when it would leave the window), a list taller than the window scrolls, and a dashed rule where `group` changes. `content` is drawn in place of an entry (pictures to press, say), which `label` then only names: a press inside it leaves the menu open, and Tab goes through its buttons. `ContextMenu` uses it          |
| `Popover`                                           | Anchored floating panel (portal, outside press/Escape close, focus returns, also when its owner closes it). `at` (`{ x, y }` on screen) instead of `trigger` opens it at a place for as long as it is mounted; it is placed again as it grows, and focus goes back to what had it. One opened from inside another belongs to it: a press there keeps both, Escape closes the inner one first and goes no further (not to a dialog around it, nor to what listens on `window`)                             |
| `ColorPicker`, `ColorField`                         | Color area + hue/opacity + hex + eyedropper (if supported) + swatches/recents; `onChange(color, opacity, {done})`: drag steps `done:false`, release/hex/swatch `done:true`; drag steps move thumbs, area, opacity track and hex text through the DOM, state syncs on release; a `ColorField` picker closed mid-drag (Escape) reports the color the drag started from, `done:true` and `dropped`                                                                                                           |
| `GradientField`                                     | Linear or Radial, angle, a bar of stops (a click adds one, 2 to 8) and the selected stop's color; `onChange(value, {done})`; dragging a stop moves the bar through the DOM, no re-render. `kit.gradient.ts`: `barBackground`, `stopAt`                                                                                                                                                                                                                                                                    |
| `PaintField`                                        | A Color \| Gradient switch over `ColorField` or `GradientField`; `onChange(value, opacity, {done})`, the switch is `done:true`. With an `opacity`, a gradient gets an Opacity % box under it (a color has it in its row). `gradientFrom(color)`: the gradient a color becomes                                                                                                                                                                                                                             |
| `SliderField`                                       | Range + number; `onInput` per move, `onCommit` once on release/Enter; no re-render while dragging (range uncontrolled, number written to the DOM). `bare` leaves out the label, as `ColorField`'s does; `resetTo`: a double click on the label puts the default back; `most`: what can be typed past the line's end; `onCancel`: Escape or a lost pointer mid-drag puts the value back instead of committing, and a drag that moved nothing commits nothing                                               |
| `FoldSection`                                       | Stateless accordion band: chevron, title, `leading` and `actions` slots. The caller keeps `open`                                                                                                                                                                                                                                                                                                                                                                                                          |
| `TypedField`                                        | A text box to type over a value: `onCommit(text)` on Enter or blur when it changed; the box then goes back to `value`, which the owner changes; `false`, Escape or unchanged text calls `onCancel`. Escape stays in the box. `autoFocus` selects the text; `invalid` marks the box, focused or not                                                                                                                                                                                                        |
| `NumberField`, `SelectField`, `ToggleRow`, `Switch` | Compact number box (`prefix` + `onInput`: a short name that scrubs, `NumberScrub`, no re-render while dragging, a scrub that ends where it began still fires `onChange`; a scrub never focuses the box; `pxPerStep`: how far it is dragged for one step; `stepped`: a typed number goes to the nearest step too; `cancelsOn`: a key press that drops the drag; `resetTo`: a double click on that name puts the default back), select, switch that shows sub-fields when on, bare switch (section headers) |
| `normalizeHex`, `hexToHsv`, `hsvToHex`              | Color helpers (`lib/color.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `shrinkDataUrl`                                     | A picture (data URL or base64 PNG) shrunk to a width as a JPEG data URL (`lib/image.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `inPopup`                                           | Whether an event's target is inside an open menu, popover or floating panel (not a modal dialog), for a listener that lets go of something on a press elsewhere (`lib/popup.ts`)                                                                                                                                                                                                                                                                                                                          |
| `isTab`                                             | Whether a key press moves the focus: Tab or Shift+Tab, with no other modifier (`lib/keys.ts`)                                                                                                                                                                                                                                                                                                                                                                                                             |
| `visibleWindow`                                     | The rows `[start, end)` a fixed-height scrolling list renders for a scroll offset, viewport and overscan (`logic/window.ts`)                                                                                                                                                                                                                                                                                                                                                                              |
| `Tooltip`                                           | Rich tooltip: `name`, `text`, `keys` in one layer on `document.body`, shown at once on hover or focus, below the thing and flipped above near the bottom of the window                                                                                                                                                                                                                                                                                                                                    |
| `Kbd`                                               | A keyboard key in running text                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `LetterToggle`                                      | A small lettered switch (M, S, R, Read: mixer strips, track headers): `on`, `label` (tooltip + aria label), `tone` `mark` (mute, arm) or `ink` (solo) while on; other button props pass through                                                                                                                                                                                                                                                                                                           |
| `InfoList`                                          | Label/value pairs in two columns, values in mono                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `SketchPage`                                        | A page with nothing on it yet: `SealSketch` over a title and one line                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `SealSketch`                                        | The foca watona drawing itself, once per mount; shows finished under reduced motion                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `SealMark`                                          | The foca watona; `rough` adds its blue construction lines, large sizes only. Light touches, never clutter                                                                                                                                                                                                                                                                                                                                                                                                 |
| `Wordmark`                                          | The logo: `SealMark` beside "cloudy clip" (top bar, splash, start screen); `seal` sets the seal's size classes                                                                                                                                                                                                                                                                                                                                                                                            |
| `startDrag`, `DRAG_PX`, `DragOptions`, `dropClick`  | A press followed on `window`: drag threshold (`DRAG_PX`, 3 px), release, Escape or pointer cancel, optional once-per-frame moves, `cancelsOn` for another key that cancels; `dropClick` keeps the click that ends a drag from what is under it (`lib/drag.ts`)                                                                                                                                                                                                                                            |
| `cn`                                                | Joins class names                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

`IconButton`, `ToolbarButton`, `Button` and `LetterToggle` honour `aria-disabled="true"` for a control that is shown but doesn't work yet: no hover change, an arrow pointer, otherwise the normal look (unlike `disabled`, which dims). The caller supplies the tooltip and a click that does nothing.

Fields (`SliderField`, `NumberField`, `TypedField`, `SelectField`, `SegmentedControl`, `ColorField`, `HexInput`, `Switch`, `ToggleRow`) take `disabled`: dimmed, nothing can be changed, and a disabled `ColorField` opens no picker.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # The Cloudy Clip UI kit: design-system components shared by the shell and modules (and, later, plugins).
brand/
  SealMark.tsx  # The foca watona, as an animator's rough: spotted, with dark deadpan open eyes.
  SealSketch.tsx  # The foca watona drawing itself: blue roughs, then the pencil line, then its fills.
  Wordmark.tsx  # The logo: the seal beside "cloudy clip".
kit/
  Button.tsx  # A text button, optionally with a leading icon.
  ColorArea.tsx  # The square where saturation (left to right) and brightness (bottom to top) are picked.
  ColorField.tsx  # A labelled row: a swatch that opens the picker, the hex text and the opacity %.
  ColorPicker.tsx  # Color area, hue, optional opacity, hex, eyedropper (where supported), swatches and recents.
  ColorSlider.tsx  # A horizontal track with a thumb, for hue or opacity.
  ColorSwatches.tsx  # A row of small color squares.
  ContextMenu.tsx  # A menu at the pointer, opened by a right click on its child.
  Dialog.tsx  # A modal panel over a dim backdrop.
  EmptyState.tsx  # Shown where there is nothing yet: the seal keeps you company.
  FloatingPanel.tsx  # A panel above a box on screen.
  FoldSection.tsx  # A pencilled title with a chevron that folds the fields under it.
  GradientField.tsx  # A gradient: its type and angle, a bar of draggable stops (a click adds one) and the selected stop's color.
  HexInput.tsx  # A hex text box: commits a valid color on Enter or blur, otherwise restores the last one.
  IconButton.tsx  # A square button that shows only an icon.
  InfoList.tsx  # Label/value pairs in two columns; values in mono so numbers line up.
  Kbd.tsx  # A keyboard key in running text, e.g. <Kbd>S</Kbd>.
  LetterToggle.tsx  # A small lettered switch, as under a mixer strip's fader or on a track header: M, S, R, Read.
  MenuList.tsx  # The entries of a menu.
  NumberField.tsx  # A compact number box that commits on Enter or blur and restores the value on bad input.
  NumberScrub.tsx  # A short label that changes a number when dragged sideways (one step per pixel, or per `pxPerStep`); a double click resets it when `resetTo` is given.
  OpacityBox.tsx  # An opacity as a % box.
  PaintField.tsx  # A color or a gradient: a Color | Gradient switch over the editor of the one that is on.
  Popover.tsx  # A floating panel anchored to a trigger, or to a place on screen.
  ProgressBar.tsx  # A thin bar for work that knows how far along it is.
  SegmentedControl.tsx  # A row of mutually exclusive choices, e.g. the preview's aspect ratio.
  SelectField.tsx  # A native select styled as the other fields.
  SketchPage.tsx  # A page with nothing on it yet: the seal draws itself over a title and one line.
  SliderField.tsx  # A labelled range with a number box.
  Switch.tsx  # A small on/off switch.
  ToggleRow.tsx  # A labelled switch that reveals its sub-fields when on.
  Toolbar.tsx  # ToolbarButton: A compact toolbar action: an icon and a short label ("Split", "Delete"). Also ToolbarSeparator.
  Tooltip.tsx  # A rich tooltip: the name, a sentence and the keys, in one floating layer on `document.body`.
  TypedField.tsx  # A text box to type over a value.
  Waveform.tsx  # A decorative waveform drawn with thin bars, for audio that has no picture.
  kit.color.ts  # CHECKERBOARD: A checkerboard to show transparency under a color. Also COLOR_KEY_STEP, DEFAULT_SWATCHES.
  kit.config.ts  # The numbers the kit's fields work with.
  kit.gradient.ts  # barBackground: The stops left to right, as a CSS gradient for a bar. Also colorOf, gradientFrom, stopAt.
  kit.number.ts  # A number brought to its nearest step and into its range.
  kit.pointer.ts  # Reports the pointer's position inside an element while it is pressed and dragged (captured, so it keeps following outside), with `done: true` on rele…
  kit.types.ts  # Types: SegmentedOption, Hsv, ColorChangeInfo, GradientValueStop, GradientValue, PaintValue, DragPosition, InfoRow, +6.
lib/
  cn.ts  # Joins class names, skipping falsy ones.
  color.ts  # normalizeHex: `#abc`, `abc` or `#aabbcc` (any case) as lowercase `#aabbcc`; null when it isn't a hex color. Also hexToHsv, hsvToHex.
  drag.ts  # DRAG_PX: How far the pointer goes before a press is a drag, in px. Also dropClick, startDrag.
  drag.types.ts  # Types: DragOptions.
  image.ts  # Shrinks a picture to `width` pixels wide (the height keeps its shape) as a JPEG data URL.
  keys.ts  # Whether a key press moves the focus: Tab or Shift+Tab.
  popup.ts  # inPopup: Whether an event's target is inside an open menu, popover or floating panel, which is drawn on `document.body`, away from what opened it. Also popupsOver.
logic/
  window.ts  # The rows `[start, end)` to render for a scroll offset: the viewport plus `overscan` rows each side.
styles/
  base.css  # Page defaults and scrollbars: a thin pencil stroke that firms up under the pointer.
  tokens.css  # Cloudy Clip design tokens, and the default theme.
```

<!-- file-tree:end -->
