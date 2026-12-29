import { deepEqual, formatTimecode, parseTimecode, type Micros } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { nearestFrame, type KeyEase } from "@/modules/project";
import type { OwnerOf } from "../keyframe.types";
import type { EditorForm, EditorState, KeyChange } from "../keyframe.editor.types";
import { clampDelta, earliestKey, movedKey } from "./moves";
import { findKeys } from "./picking";
import { selectedCurves, selectedSegments } from "./segments";

const LINEAR: KeyEase = { kind: "linear" };

/** What all of them are, or undefined when they differ. */
const shared = <T>(all: readonly T[]): T | undefined =>
  all.every((one) => deepEqual(one, all[0])) ? all[0] : undefined;

/** What the popover shows for the selected keys; undefined when none of them is there. */
export function editorState(
  ownerOf: OwnerOf,
  selection: readonly KeyRef[],
): EditorState | undefined {
  const found = findKeys(ownerOf, selection);
  const first = earliestKey(found);
  if (!first) return undefined;
  const oneField = found.every(
    ({ ref, track }) => ref.path === first.ref.path && track.blend === first.track.blend,
  );
  const segments = selectedSegments(ownerOf, selection);
  return {
    keys: found.map(({ ref }) => ref),
    owner: first.owner,
    time: first.owner.toTimeline(first.key.t),
    value: oneField ? shared(found.map(({ key }) => key.value)) : undefined,
    field: oneField ? first.owner.fields.find(({ path }) => path === first.ref.path) : undefined,
    // Not the last key's own curve, which no segment shows.
    ease: shared(findKeys(ownerOf, segments).map(({ key }) => key.ease ?? LINEAR)),
    curveKeys: selectedCurves(ownerOf, selection),
  };
}

/** Whether a text of the Time box means this time: it shows hundredths, so a key between two reads as one. */
function says(text: string, time: Micros): boolean {
  const shown = formatTimecode(time);
  const typed = parseTimecode(text);
  return text === shown || (typed !== null && typed === parseTimecode(shown));
}

/**
 * The input of `keyframe.change` for what the form changed since it opened, or null when that is
 * nothing. `now` is the same keys read again as it is saved: a typed time is where the earliest one
 * lands from where it is by then, on a frame, and as in a drag the keys keep their distances and none
 * leaves its owner.
 */
export function editorChange(
  ownerOf: OwnerOf,
  opened: EditorState,
  now: EditorState,
  { time, value, ease }: EditorForm,
): KeyChange | null {
  const typed = parseTimecode(time);
  const moves = typed !== null && !says(time, opened.time) && !says(time, now.time);
  const moved = findKeys(ownerOf, now.keys).map(movedKey);
  const delta = moves ? clampDelta(moved, nearestFrame(typed, now.owner.fps) - now.time) : 0;
  const eases = ease && !deepEqual(ease, opened.ease) && now.curveKeys.length > 0;
  const change = {
    ...(delta !== 0 && { delta }),
    ...(value !== undefined && !deepEqual(value, opened.value) && { value }),
    ...(eases && { ease, easeKeys: now.curveKeys }),
  };
  return Object.keys(change).length > 0 ? { keys: now.keys, ...change } : null;
}
