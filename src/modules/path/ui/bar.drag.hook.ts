import { useKernel, useModule } from "@/core";
import { animationRef, trackAt } from "@/modules/animation";
import { previewRef } from "@/modules/preview";
import { compositionOf, KEY_PATHS, projectRef, trackValue, type Clip } from "@/modules/project";
import { pxToTime, timelineConfig, timelineRef, useSnapCandidates } from "@/modules/timeline";
import { dragTrip } from "../logic/bar";
import { followerOf, seat } from "../logic/followers";
import { markTime, moveMark } from "../logic/marks";
import { markPath } from "../path.mark.commands";
import { retimePath } from "../path.trip.commands";
import type { BarDragOptions, BarGrip, BarPart, TripGrip } from "../path.bar.types";
import { startBarDrag } from "./bar.gesture";

/** Starts a drag on a clip's bar (`startBarDrag`), of its trip (`path.retime`) or a mark (`path.mark`). */
export function useBarDrag(): (event: PointerEvent, clip: Clip, grip: BarGrip) => void {
  const { bus } = useKernel();
  const project = useModule(projectRef).store;
  const animation = useModule(animationRef);
  const { playback, previewProps } = useModule(previewRef);
  const { view, snapLine } = useModule(timelineRef);
  const snapCandidates = useSnapCandidates();

  return (event, clip, grip) => {
    const state = project.getState();
    const follower = followerOf(state, clip.id);
    const root =
      event.target instanceof Element && event.target.closest(timelineConfig.selectors.content);
    const parts = (follower?.clips ?? []).flatMap((part): BarPart[] => {
      const owner = animation.owner(state, part.id);
      const track = owner && trackAt(owner, KEY_PATHS.progress);
      return track ? [{ clip: part, owner, track }] : [];
    });
    const held = parts.find((part) => part.clip.id === clip.id);
    if (!follower || !root || !held) return;
    const { owner, track } = held;
    const { pxPerSecond } = view.getState();
    const clipId = clip.id;

    const tripStep = (grabbed: TripGrip): BarDragOptions["step"] => {
      const threshold = pxToTime(timelineConfig.snap.px, pxPerSecond);
      return (by, candidates) => {
        const trip = dragTrip(follower, grabbed, by, { candidates, threshold, frame: owner.frame });
        const { leaves, arrives } = trip;
        const same = leaves === follower.leaves && arrives === follower.arrives;
        return {
          tracks: parts.map((part) => seat(part.owner, part.track, trip)),
          edges: grabbed === "trip" ? [leaves, arrives] : [trip[grabbed]],
          send: same ? null : () => bus.run(retimePath, { clipId, leaves, arrives }),
        };
      };
    };
    const markStep = (keyId: string): BarDragOptions["step"] => {
      const from = owner.toTimeline(track.keys.find(({ id }) => id === keyId)?.t ?? 0);
      return (by) => {
        const frames = Math.round((from + by) / owner.frame) * owner.frame;
        const at = markTime(owner, track, follower, keyId, frames);
        return {
          tracks: parts.map((part) => moveMark(part.owner, part.track, from, at)),
          edges: [],
          send: at === from ? null : () => bus.run(markPath, { clipId, keyId, at }),
        };
      };
    };
    const { room, clips } = follower;
    const { id: compositionId } = compositionOf(state, state.tracks[clip.trackId]!);
    const ignore = new Set(clips.map(({ id }) => id));
    startBarDrag({
      event,
      root,
      parts,
      pxPerSecond,
      candidates: [
        ...snapCandidates(state, compositionId, playback.getTime(), ignore),
        room.from,
        room.to,
      ],
      snapLine,
      step: typeof grip === "object" ? markStep(grip.mark) : tripStep(grip),
      preview(part, keys) {
        const now = part.owner.toKeyTime(playback.getTime());
        previewProps(part.clip.id, keys && { follow: { progress: trackValue(keys, now) } });
      },
    });
  };
}
