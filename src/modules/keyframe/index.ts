/**
 * Keyframe module: keys on the values of a clip, or of any other owner of keys, and the commands that edit them.
 * @module keyframe
 */
/** Adds, removes, moves and changes keys; clears whole tracks. */
export { clearKeys } from "./keyframe.commands";
/** Curves, easing into and out of keys, and what happens before the first key and after the last. */
export { easeKeys, setEase, setLoop } from "./keyframe.ease.commands";
/** Shows the timeline as Normal, Keyframes or Curves; which keys are picked there is `KeyframeApi.view`. */
export { toggleMode } from "./keyframe.view.commands";
/** A value as a row of the panel shows it, by what its field says: "240 px", "85 %", "90°". */
export { formatValue } from "./logic/format";
/** One side of keys: its handle, its hold and its speed. */
export { setSide } from "./keyframe.side.command";
/** Stretches keys around a time, or flips them. */
export { scaleKeys } from "./keyframe.scale.command";
/** Changes the time, value and curve of keys in one step. */
export { changeKeys } from "./keyframe.change.command";
/** Turns a bounce or an elastic between two keys into keys to move one by one. */
export { toPoints } from "./keyframe.points.command";
/** Copies keys to another time on their own fields, without the clipboard. */
export { duplicateKeys } from "./keyframe.duplicate.command";
/** Copy keys to your own clipboard and paste them onto other owners. */
export { copyKeys, pasteKeys } from "./keyframe.clipboard.commands";
export { moveKeys, removeKeys, setKey, setKeys, setKeyValues } from "./keyframe.edit.commands";
/**
 * Replaces an owner's keys inside one or more spans of time with points that run straight between
 * them, the field outside the spans playing as before: a drawn stroke or a pass, as one step.
 */
export { writeKeySpan } from "./keyframe.span.command";
/** The diamond and arrows at the end of a row: key a clip's paths at the playhead, jump between keys. */
export { KeyAction } from "./ui";
/** One key as a diamond at `x` (and `y`, off a band): the diamond the volume lines draw their points with. */
export { KeyDiamond } from "./ui";
/** The dashed line of a movement over the frame (`d` in output px from its center); it takes no presses. */
export { MovementLine } from "./ui";
/**
 * The curves as pictures to pick one from: `current` (a curve, or none) is marked, `onPick` gets the
 * one pressed, the ids in `first` show before the rest.
 */
export { CurvePicker } from "./ui";
export { keyShapes } from "./logic/sides";
/**
 * For commands that take a curve as these do: its input, a curve's id or a curve (`presetOrEase`), the
 * curve asked for, or `keyframe.unknown_curve` (`askedEase`).
 */
export { askedEase, presetOrEase } from "./keyframe.guards";
export type {
  CopiedKey,
  CopiedKeys,
  KeyframeApi,
  KeyframeClipboard,
  CurveList,
  CurvePickerProps,
  CurvePreset,
  ListedCurve,
  KeyframeViewState,
  KeyShapes,
  SideShape,
} from "./keyframe.types";

/**
 * More curves between two keys: an addon declares them with `defineEasePreset` and contributes them to
 * `easePresets`. `keyframeRef`'s `curves` lists them with the built-in and saved ones.
 */
export { defineEasePreset, easePresets } from "./keyframe.points";

/** Module definition, loaded by the app shell. */
export { keyframeModule } from "./keyframe.module";
/** Handle for `require(keyframeRef)` / `useModule(keyframeRef)`. */
export { keyframeRef } from "./keyframe.ref";
