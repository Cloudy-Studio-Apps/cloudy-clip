/**
 * Text module: text clips drawn over the video, added from the Text tab or by agents.
 * @module text
 */
/** Applies a preset look (title, highlight, outline, pop, lower-third) to text clips. */
export { applyTextPreset } from "./text.preset.command";
/** The values a text clip declares. */
export { textProperties } from "./text.element";
/** The sections of a text clip's panel. */
export { textPanelLayout } from "./text.panel";
/** Whether a clip is a text clip. */
export { isTextClip } from "./text.guards";
/**
 * The style as a text clip would store it: faces snapped to the family, colors as the patch schema
 * writes them.
 */
export { normalizeTextStyle } from "./text.guards";
/** The default style for a frame format, and the style a text clip is drawn with. */
export { defaultTextStyle, textStyleOf } from "./logic/layout";
/** Lays out words in a style: lines, box and positions from the box center. */
export { textLayout } from "./logic/layout";
/** The words as they are drawn (capitals applied). */
export { displayText } from "./logic/layout";
/** How many places the pieces of some words have in an order: what an animation's length is shared by. */
export { placesOf } from "./logic/units";
/** When each animation of a list plays, from the clip's start. */
export { animationSpans } from "./logic/animations.time";
/** The schema of a text's `animations`, and of an animation's unit, order and time to play at. */
export { textAnimationsSchema, textOrder, textUnit, textWhen } from "./logic/animations.schema";
/** The animations of a stored list: all that are as the schema says, and of those the ones that are on. */
export { playable, readAnimations } from "./logic/animations.schema";
/** The animations of a text cut in two by its words, and of two made one: each plays whole. */
export { joinedAnimations, wholeAnimations } from "./logic/animations.whole";
/** The numbers and defaults of texts: the ranges of an animation's values and how many a text can have. */
export { textConfig } from "./text.config";
/** The preset's style fields for a frame format. */
export { presetStyle, presetTransform } from "./logic/presets";
export type {
  TextAnimation,
  TextAnimationBase,
  TextChannel,
  TextCut,
  TextDrawer,
  TextEdgeAnimation,
  TextField,
  TextLoopAnimation,
  TextLoopChannel,
  TextOrder,
  TextUnit,
  TextWhen,
} from "./text.animation.types";
export type { TextApi, TextPresetId, TextProps, TextStyle } from "./text.types";

/** Module definition, loaded by the app shell. */
export { textModule } from "./text.module";
/** Handle for `require(textRef)` / `useModule(textRef)`. */
export { textRef } from "./text.ref";
