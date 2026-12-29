import { deepEqual, formatTimecode, parseTimecode, type Micros } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { nearestFrame, type KeyEase } from "@/modules/project";
import type { EditorForm, EditorState, KeyChange, OwnerOf } from "../keyframe.types";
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

/**
 * The time the text of the Time box means, on a frame; null when it can't be read. The box shows
 * hundredths, so the time it opened with is the key's own, on a frame or not.
 */
export function typedTime({ time, owner }: EditorState, text: string): Micros | null {
  const shown = formatTimecode(time);
  if (text === shown) return time;
  const typed = parseTimecode(text);
  if (typed === null) return null;
  return typed === parseTimecode(shown) ? time : nearestFrame(typed, owner.fps);
}

/** The input of `keyframe.change` with only what the form changed, or null when that is nothing. */
export function editorChange(state: EditorState, form: EditorForm): KeyChange | null {
  const delta = (typedTime(state, form.time) ?? state.time) - state.time;
  const { value, ease } = form;
  const change = {
    ...(delta !== 0 && { delta }),
    ...(value !== undefined && !deepEqual(value, state.value) && { value }),
    ...(ease && !deepEqual(ease, state.ease) && { ease, easeKeys: state.curveKeys }),
  };
  return Object.keys(change).length > 0 ? { keys: state.keys, ...change } : null;
}
