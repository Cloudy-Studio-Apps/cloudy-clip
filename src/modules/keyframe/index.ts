/**
 * Keyframe module: keys on a clip's values over time, and the commands that edit them.
 * @module keyframe
 */
/** Adds, removes, moves and changes keys; clears whole tracks. */
export { clearKeys } from "./keyframe.commands";
/** Curves, and what happens before the first key and after the last. */
export { setEase, setLoop } from "./keyframe.ease.commands";
/** Stretches keys around a time, or flips them. */
export { scaleKeys } from "./keyframe.scale.command";
/** Copy keys to your own clipboard and paste them onto their owners (clips). */
export { copyKeys, pasteKeys } from "./keyframe.clipboard.commands";
export { moveKeys, removeKeys, setKey, setKeys, setKeyValues } from "./keyframe.edit.commands";
/**
 * Replaces an owner's keys inside one or more spans of time with points that run straight between
 * them, the field outside the spans playing as before: a drawn stroke or a pass, as one step.
 */
export { writeKeySpan } from "./keyframe.span.command";
/** The diamond and arrows at the end of a row: key a clip's paths at the playhead, jump between keys. */
export { KeyAction } from "./ui";
/** One key as a rotated square at `x` (and `y`, off a band): the diamond a clip's volume line draws its points with. */
export { KeyDiamond } from "./ui";
export type {
  CopiedKey,
  CopiedKeys,
  KeyframeApi,
  KeyframeClipboard,
  KeyframeViewState,
} from "./keyframe.types";

/** Module definition, loaded by the app shell. */
export { keyframeModule } from "./keyframe.module";
/** Handle for `require(keyframeRef)` / `useModule(keyframeRef)`. */
export { keyframeRef } from "./keyframe.ref";
