import { produce } from "immer";
import { createId, type CommandContext, type Micros } from "@/core";
import { elementRef, minimizeProps, resolveProps } from "@/modules/element";
import {
  type Clip,
  type ClipId,
  type ProjectState,
  clipHasKeys,
  contentTime,
  followsFileTime,
  formatOf,
  sharedValues,
  sourceTimeAt,
  splitMotion,
} from "@/modules/project";
import { sortClipIds } from "./logic/placement";
import { fitJunctions } from "./timeline.junctions";
import type { JunctionKindOf, SplitProps } from "./timeline.types";

/** `state` with the clips split at a time: the right halves stay linked, junctions are kept. */
export function splitClips(
  state: ProjectState,
  at: Micros,
  targets: readonly Clip[],
  kindOf: JunctionKindOf,
  splitProps: SplitProps,
): { next: ProjectState; created: ClipId[] } {
  // Right halves of one linked pair share a new link.
  const rightLinks = new Map<string, string>();
  const created: string[] = [];
  const split = produce(state, (draft) => {
    for (const target of targets) {
      const left = draft.clips[target.id]!;
      const offset = at - left.start;
      const motion = splitMotion(state, target, offset);
      const props = splitProps(target, offset);
      let linkId: string | undefined;
      if (left.linkId) {
        linkId = rightLinks.get(left.linkId) ?? createId("link");
        rightLinks.set(left.linkId, linkId);
      }
      const base = {
        id: createId("clip"),
        trackId: left.trackId,
        start: at,
        duration: left.duration - offset,
        // Both halves stay on the motion path, with the Progress keys copied below.
        ...sharedValues(target),
        ...(left.speed && { speed: { ...left.speed } }),
        // The grade, its stored versions and its shot group go with both halves.
        ...(left.grade && { grade: structuredClone(target.grade!) }),
        ...(left.gradeVersions && { gradeVersions: structuredClone(target.gradeVersions!) }),
        ...(left.gradeVersion !== undefined && { gradeVersion: left.gradeVersion }),
        ...(left.gradeGroup !== undefined && { gradeGroup: left.gradeGroup }),
        // Both halves keep the curve, and the right one starts where the cut is on the picture.
        ...(target.animation && { animation: structuredClone(target.animation) }),
        // A key track parked in a grade version keeps its time too.
        ...(clipHasKeys(target) && { animationOrigin: contentTime(target, at) }),
        // Masks and the matte stay on both halves (their keys are in `animation`).
        ...(target.masks && { masks: structuredClone(target.masks) }),
        ...(target.maskOrder && { maskOrder: [...target.maskOrder] }),
        ...(target.matte && { matte: { ...target.matte } }),
        ...(target.subtitle && { subtitle: { ...target.subtitle } }),
        // Each half plays its piece of In, Out and Loop.
        ...(motion.right && { motion: structuredClone(motion.right) }),
        ...(left.disabled && { disabled: true as const }),
        // A fade stays on the outer edge of its piece.
        ...(left.sound && { sound: { ...structuredClone(target.sound!), fadeIn: 0 } }),
        ...(linkId && { linkId }),
      };
      // Text and images have no time of their own, so their `sourceIn` stays 0.
      const right: Clip = {
        ...base,
        kind: left.kind,
        props: structuredClone(props.right),
        ...(left.mediaId !== undefined && { mediaId: left.mediaId }),
        ...(left.compositionRef !== undefined && { compositionRef: left.compositionRef }),
        sourceIn:
          followsFileTime(draft, left) || left.speed?.rate === 0 ? sourceTimeAt(target, at) : 0,
      };
      if (left.speed?.reversed) {
        // Played backwards, the left half is the later part of the file.
        [left.sourceIn, right.sourceIn] = [right.sourceIn, left.sourceIn];
      }
      left.duration = offset;
      left.props = props.left;
      if (left.sound) left.sound.fadeOut = 0;
      if (motion.left) left.motion = motion.left;
      else delete left.motion;
      draft.clips[right.id] = right;
      const track = draft.tracks[left.trackId]!;
      track.clipIds = sortClipIds([...track.clipIds, right.id], draft.clips);
      // The cut at the clip's end now follows its right half.
      for (const junction of Object.values(draft.junctions)) {
        if (junction.leftClipId === left.id) junction.leftClipId = right.id;
      }
      created.push(right.id);
    }
  });
  const next = fitJunctions(split, [...targets.map((t) => t.id), ...created], kindOf);
  return { next, created };
}

/** `SplitProps` by the clip's element: it says what each half keeps of its values, or both store the same. */
export function splitPropsBy(ctx: CommandContext, state: ProjectState): SplitProps {
  const elements = ctx.require(elementRef);
  return (clip, at) => {
    const { kind, props, duration } = clip;
    const definition = elements.get(kind)?.definition;
    if (!definition?.split) return { left: props, right: props };
    const defaults = definition.defaults(formatOf(state, clip));
    const whole = resolveProps(props, defaults);
    const { left, right } = definition.split(whole, { duration, at });
    const stored = (half: Record<string, unknown>) =>
      minimizeProps({ ...whole, ...half }, defaults);
    return { left: stored(left), right: stored(right) };
  };
}
