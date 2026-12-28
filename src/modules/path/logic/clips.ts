import type { ElementApi } from "@/modules/element";
import type { Clip, ClipId, ProjectState } from "@/modules/project";
import { followGroup } from "../path.group";

/** Whether a clip has a picture a path can move: its element takes the follow group. */
export function canFollow(
  elements: Pick<ElementApi, "get">,
  state: ProjectState,
  clipId: ClipId,
): boolean {
  const clip = state.clips[clipId];
  const track = state.tracks[clip?.trackId ?? ""];
  if (!clip || !track) return false;
  const groups = elements.get(clip.kind ?? "media")?.groups;
  return !!groups?.some(
    (group) => group.id === followGroup.id && group.appliesTo?.(clip, track) !== false,
  );
}

/** A clip's name, as the timeline writes it on the clip. */
export function clipName(
  elements: Pick<ElementApi, "get">,
  state: ProjectState,
  clip: Clip,
): string {
  const shown = elements
    .get(clip.kind)
    ?.definition.display(clip, { project: state, track: state.tracks[clip.trackId] });
  return shown?.label ?? clip.kind ?? "media";
}
