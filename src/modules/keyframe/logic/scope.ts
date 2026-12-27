import type { TimelineScopeName } from "@/core";
import type { KeyOwner, KeyRef } from "@/modules/animation";
import type { Clip, ProjectState } from "@/modules/project";
import { clipsInScope } from "@/modules/timeline";
import type { OwnerOf } from "../keyframe.types";

/**
 * The owners a timeline scope lists: a clip where the timeline draws it, any other owner on
 * `"all"`, and on `"sound"` when its keys are sound.
 */
export function ownersInScope(
  state: ProjectState,
  owners: readonly KeyOwner[],
  scope: TimelineScopeName,
): KeyOwner[] {
  return owners.filter((owner) => {
    const clip = state.clips[owner.id];
    if (clip) return clipsInScope(state, [clip], scope).length > 0;
    return scope === "all" || (scope === "sound" && owner.sound);
  });
}

/** The keys of the owners a timeline scope lists: on `"sound"`, never a picture's. */
export function keysInScope(
  state: ProjectState,
  ownerOf: OwnerOf,
  keys: readonly KeyRef[],
  scope: TimelineScopeName,
): KeyRef[] {
  const owners = keys.flatMap((key) => ownerOf(key.ownerId) ?? []);
  const listed = new Set(ownersInScope(state, owners, scope).map((owner) => owner.id));
  return keys.filter((key) => listed.has(key.ownerId));
}

/**
 * What the panel pastes onto: of the selected clips those the scope lists, and beside them the
 * owners that aren't clips whose keys are selected.
 */
export function pasteTargets(
  state: ProjectState,
  ownerOf: OwnerOf,
  clips: readonly Clip[],
  selection: readonly KeyRef[],
  scope: TimelineScopeName,
): string[] {
  const others = keysInScope(state, ownerOf, selection, scope)
    .map((key) => key.ownerId)
    .filter((id) => !Object.hasOwn(state.clips, id));
  return [...new Set([...clipsInScope(state, clips, scope).map((clip) => clip.id), ...others])];
}
