/**
 * The Cloudy Clip UI kit: design-system components shared by the shell and modules (and, later,
 * plugins). Not a module: it has no state and registers nothing. Import from `@/ui` only.
 * Tokens live in `styles/tokens.css` and are mapped to Tailwind in `src/index.css`.
 * @module ui
 */

/** Joins class names, skipping falsy ones. */
export { cn } from "./lib/cn";

/**
 * Whether an event's target is inside an open menu, popover or floating panel. For a listener that lets go of something on a
 * press elsewhere: choosing an entry is still working on what the menu was opened on.
 */
export { inPopup } from "./lib/popup";
/** Whether a key press moves the focus: Tab or Shift+Tab, with no other modifier. */
export { isTab } from "./lib/keys";

/** Shrinks a picture (a data URL or base64 PNG) to a width as a JPEG data URL. */
export { shrinkDataUrl } from "./lib/image";

/**
 * Follows a press until release or cancel, with a drag threshold, Escape and optional per-frame
 * moves; `DRAG_PX` is how far the pointer goes before a press is a drag.
 */
export { dropClick, startDrag, DRAG_PX } from "./lib/drag";
export type { DragOptions } from "./lib/drag.types";

/** The foca watona of the Cloudy Studio family, for the logo, empty states and waiting; `rough` adds its blue construction lines. */
export { SealMark } from "./brand/SealMark";

/** The foca watona drawing itself, for an empty page; finished at once under reduced motion. */
export { SealSketch } from "./brand/SealSketch";

/** The logo: the seal beside "cloudy clip"; `seal` sizes (and animates) the seal. */
export { Wordmark } from "./brand/Wordmark";

/** A page with nothing on it yet: the seal draws itself over a title and one line. */
export { SketchPage } from "./kit/SketchPage";
/** A text button: `primary`, `secondary` or `mark`, `sm` or `md`. */
export { Button } from "./kit/Button";
/** A square icon-only button with a tooltip (`tip` makes it a rich one); `active` for toggles, `solid` for play. */
export { IconButton } from "./kit/IconButton";
/** A rich tooltip: the name, a sentence and the keys, in one layer that shows at once and flips above near the bottom. */
export { Tooltip } from "./kit/Tooltip";
/** A row of mutually exclusive choices. */
export { SegmentedControl } from "./kit/SegmentedControl";
/** Compact toolbar actions and the separator between their groups. */
export { ToolbarButton, ToolbarSeparator } from "./kit/Toolbar";
/**
 * A still picture that plays under the pointer or with the focus, never with reduced motion: the
 * canvas, and the hook that draws it with a `PreviewDraw` and `PreviewTimes`.
 */
export { PreviewTile } from "./kit/PreviewTile";
export { usePreviewTile } from "./kit/preview.tile.hook";
export type { PreviewDraw, PreviewTimes } from "./kit/kit.types";
/** A tile to pick, its picture ringed over its name; `tileRing` is that ring for a tile of another layout. */
export { TileButton } from "./kit/TileButton";
export { tileRing } from "./kit/tile.ring";
/** A thin progress bar from 0 to 1. */
export { ProgressBar } from "./kit/ProgressBar";
/** The seal's "nothing here yet" panel, with an optional action. */
export { EmptyState } from "./kit/EmptyState";
/** A decorative waveform for audio, stretched or repeated. */
export { Waveform } from "./kit/Waveform";
/** A keyboard key in running text. */
export { Kbd } from "./kit/Kbd";
/** A modal panel over a dim backdrop, closed by Escape or a press outside. */
export { Dialog } from "./kit/Dialog";
/** A menu at the pointer, opened by a right click. */
export { ContextMenu } from "./kit/ContextMenu";
/** The entries of a menu, with shortcuts and submenus. */
export { MenuList } from "./kit/MenuList";
/** A floating panel anchored to a trigger: portal, outside-press and Escape close, focus returns. */
export { Popover } from "./kit/Popover";
/** A floating panel above a box on screen, such as a clip: it follows the box and closes on an outside press or Escape. */
export { FloatingPanel } from "./kit/FloatingPanel";
/** Saturation/brightness area, hue and opacity sliders, hex, eyedropper, swatches and recents. */
export { ColorPicker } from "./kit/ColorPicker";
/** A labelled swatch button that opens a `ColorPicker`, with hex and opacity % boxes. */
export { ColorField } from "./kit/ColorField";
/** A labelled range plus number box: `onInput` per move, `onCommit` once on release or Enter. */
export { SliderField } from "./kit/SliderField";
/** A compact number box that commits on Enter or blur. */
export { NumberField } from "./kit/NumberField";
/** A text box to type over a value: `onCommit` on Enter or blur, Escape or a refusal puts it back. */
export { TypedField } from "./kit/TypedField";
/** A gradient: type, angle, a bar of draggable stops and the selected stop's color. */
export { GradientField } from "./kit/GradientField";
/** A color or a gradient: a Color | Gradient switch over the editor of the one that is on. */
export { PaintField } from "./kit/PaintField";
/** A new gradient from a color, to a darker shade of it (a lighter one when the color is dark). */
export { gradientFrom } from "./kit/kit.gradient";
/** A small on/off switch. */
export { Switch } from "./kit/Switch";
/** A small lettered switch (M, S, R, Read): `mark` or `ink` while on; extra button props pass through. */
export { LetterToggle } from "./kit/LetterToggle";
/** A labelled switch that shows its sub-fields while on. */
export { ToggleRow } from "./kit/ToggleRow";
/** A pencilled title with a chevron that folds the fields under it. */
export { FoldSection } from "./kit/FoldSection";
/** A native select styled as the other fields. */
export { SelectField } from "./kit/SelectField";
/** Label/value pairs in two columns; values in mono. */
export { InfoList } from "./kit/InfoList";
/** The rows `[start, end)` of a fixed-height list to render for a scroll offset, with overscan. */
export { visibleWindow } from "./logic/window";
/** Normalizes `#abc`/`abc`/`#aabbcc` to lowercase `#aabbcc`, or null. */
export { normalizeHex, hexToHsv, hsvToHex } from "./lib/color";

export type {
  SegmentedOption,
  ColorChangeInfo,
  GradientValue,
  GradientValueStop,
  Hsv,
  InfoRow,
  MenuItem,
  MenuPoint,
  PaintValue,
  PanelAnchor,
  TipContent,
} from "./kit/kit.types";
