import { deepEqual, formatTimecode, parseTimecode, type Micros } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { nearestFrame, type KeyEase } from "@/modules/project";
import type { EditorForm, EditorState, KeyChange, OwnerOf } from "../keyframe.types";
import { clampDelta, movedKey } from "./moves";
import { findKey } from "./picking";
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
  const found = selection.flatMap((ref) => {
    const hit = findKey(ownerOf, ref);
    return hit ? [{ ...hit, ref, time: hit.owner.toTimeline(hit.key.t) }] : [];
  });
  if (found.length === 0) return undefined;
  const first = found.reduce((a, b) => (b.time < a.time ? b : a));
  const oneField = found.every(
    ({ ref, track }) => ref.path === first.ref.path && track.blend === first.track.blend,
  );
  const segments = selectedSegments(ownerOf, selection);
  return {
    keys: found.map(({ ref }) => ref),
    owner: first.owner,
    time: first.time,
    value: oneField ? shared(found.map(({ key }) => key.value)) : undefined,
    field: oneField ? first.owner.fields.find(({ path }) => path === first.ref.path) : undefined,
    // Not the last key's own curve, which no segment shows.
    ease: shared(segments.map((ref) => findKey(ownerOf, ref)?.key.ease ?? LINEAR)),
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
  const moved = now.keys.flatMap((ref) => {
    const found = findKey(ownerOf, ref);
    return found ? [movedKey(found)] : [];
  });
  const delta = moves ? clampDelta(moved, nearestFrame(typed, now.owner.fps) - now.time) : 0;
  const eases = ease && !deepEqual(ease, opened.ease) && now.curveKeys.length > 0;
  const change = {
    ...(delta !== 0 && { delta }),
    ...(value !== undefined && !deepEqual(value, opened.value) && { value }),
    ...(eases && { ease, easeKeys: now.curveKeys }),
  };
  return Object.keys(change).length > 0 ? { keys: now.keys, ...change } : null;
}
