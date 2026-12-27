import type { TimelineScopeName } from "@/core";
import type { KeyRef } from "@/modules/animation";
import type { ProjectState } from "@/modules/project";
import { clipsInScope } from "@/modules/timeline";

/** The keys of the clips a timeline scope lists: on `"sound"`, never a picture's. */
export function keysInScope(
  state: ProjectState,
  keys: readonly KeyRef[],
  scope: TimelineScopeName,
): KeyRef[] {
  const clips = keys.flatMap((key) => state.clips[key.ownerId] ?? []);
  const listed = new Set(clipsInScope(state, clips, scope).map((clip) => clip.id));
  return keys.filter((key) => listed.has(key.ownerId));
}
