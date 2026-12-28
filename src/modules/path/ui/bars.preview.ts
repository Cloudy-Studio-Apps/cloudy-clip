import { trackAt, type AnimationApi } from "@/modules/animation";
import type { PreviewApi } from "@/modules/preview";
import { KEY_PATHS, trackValue, type Clip, type ProjectState } from "@/modules/project";
import { barOf } from "../logic/bar";
import type { BarDragOptions, BarPart, BarsPreview } from "../path.bar.types";
import { paintBar } from "./bar.paint";

/** The clips that have Progress keys to change. */
export function barParts(
  animation: AnimationApi,
  state: ProjectState,
  clips: readonly Clip[],
): BarPart[] {
  return clips.flatMap((clip): BarPart[] => {
    const owner = animation.owner(state, clip.id);
    const track = owner && trackAt(owner, KEY_PATHS.progress);
    return track && track.keys.length > 1 ? [{ clip, owner, track }] : [];
  });
}

/** Shows a clip's picture where these Progress keys would put it at the playhead. */
export function picturePreview(
  playback: PreviewApi["playback"],
  previewProps: PreviewApi["previewProps"],
): BarDragOptions["preview"] {
  return (part, keys) => {
    const now = part.owner.toKeyTime(playback.getTime());
    previewProps(part.clip.id, keys && { follow: { progress: trackValue(keys, now) } });
  };
}

/** Previews other Progress keys for some clips: their bars in the DOM under `root`, and their pictures. */
export function barsPreview(
  root: ParentNode,
  parts: readonly BarPart[],
  preview: BarDragOptions["preview"],
): BarsPreview {
  // Only those near the viewport are drawn.
  const bars = parts.map(({ clip }) => [
    ...root.querySelectorAll<HTMLElement>(`[data-path-bar="${clip.id}"]`),
  ]);
  const paint = (clips: readonly (Clip | undefined)[]) =>
    clips.forEach((clip, i) => {
      const bar = clip && barOf(clip);
      if (bar) bars[i]!.forEach((el) => paintBar(el, clip, bar));
    });
  return {
    show(tracks) {
      paint(
        parts.map(({ clip }, i) => ({
          ...clip,
          animation: { ...clip.animation, [KEY_PATHS.progress]: tracks[i]! },
        })),
      );
      parts.forEach((part, i) => preview(part, tracks[i]!));
    },
    putBack: (now) => paint(parts.map(({ clip }) => (now ? now[clip.id] : clip))),
    clear: () => parts.forEach((part) => preview(part, null)),
  };
}
