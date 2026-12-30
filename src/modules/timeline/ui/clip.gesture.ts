import type { CommandBus, Micros, PatchableStore, TimelineScopeName } from "@/core";
import type { StoreApi } from "zustand/vanilla";
import { type Clip, type ProjectState, compositionOf } from "@/modules/project";
import type { MediaApi } from "@/modules/media";
import type { PlaybackClock } from "@/modules/preview";
import { startDrag } from "@/ui";
import { laneDropTarget } from "../logic/drop";
import { pxToTime, timeToPx } from "../logic/geometry";
import { clipsToMove, fits } from "../logic/moving";
import { clampTrim, snapSpan, snapTime } from "../logic/placement";
import { linkedTrimEdge, trimLimits } from "../logic/trim";
import { moveClip, moveClips, trimClip } from "../timeline.commands";
import { timelineConfig } from "../timeline.config";
import type {
  ClipGestureMode,
  JunctionKindOf,
  SnapCandidates,
  TimelineApi,
  TimelineViewState,
} from "../timeline.types";
import { laneBoxes } from "./lane-boxes";

/** How far into a clip the pointer is, in px, also over something drawn on it (`offsetX` counts from that). */
export const offsetIn = (clip: Element, { clientX }: { clientX: number }) =>
  clientX - clip.getBoundingClientRect().left;

/** Picks the gesture from where the clip was grabbed. */
export function gestureMode(offsetX: number, width: number): ClipGestureMode {
  const handle = Math.min(timelineConfig.clip.trimHandle, width / timelineConfig.clip.trimShare);
  if (offsetX <= handle) return "trim-start";
  if (offsetX >= width - handle) return "trim-end";
  return "move";
}

/**
 * Runs a move or trim gesture on a clip element. A move takes the rest of the selection along when
 * the clip is in it (`clipsToMove`), each clip on its own track; only a clip dragged alone, with its
 * linked partners, changes track. A trim is of the one clip and its partners. Feedback is applied
 * directly to the elements' style (no React renders while dragging); exactly one command is sent on
 * release, none on Escape, which puts the clips back.
 */
export function startClipGesture(options: {
  bus: CommandBus;
  clip: Clip;
  element: HTMLElement;
  root: HTMLElement;
  down: PointerEvent;
  /** The timeline's view state (zoom, selection). */
  view: StoreApi<TimelineViewState>;
  /** The playhead, a snap target. */
  playback: PlaybackClock;
  /** Media metadata, to clamp trims to the source length. */
  media: MediaApi;
  /** The project document, read for snapping and track kinds. */
  project: PatchableStore<ProjectState>;
  /** The junction kinds, so a move that resizes a joined overlap within limits stays valid. */
  kindOf: JunctionKindOf;
  /** The panel's scope: on `"sound"`, a linked sound is unlinked first and its picture stays. */
  scope: TimelineScopeName;
  /** Where the line at the snapped edge is shown (`timeline.snapLine`). */
  snapLine: TimelineApi["snapLine"];
  /** What the clip's edges snap to (`useSnapCandidates()`). */
  snapCandidates: SnapCandidates;
  /** A press released without a drag. */
  onClick?: () => void;
}): void {
  const { bus, clip, element, root, down, view, playback, media, project, kindOf } = options;
  const { scope, snapCandidates, snapLine, onClick } = options;
  const soundOnly = scope === "sound";
  const { pxPerSecond, selection } = view.getState();
  const mode = gestureMode(offsetIn(element, down), element.offsetWidth);
  const state = project.getState();
  const threshold = pxToTime(timelineConfig.snap.px, pxPerSecond);
  const stripsOfClip = (id: string) => [
    ...root.querySelectorAll<HTMLElement>(`[data-strip-of="${id}"]`),
  ];
  const alone = clipsToMove(state, clip.id, [], scope);
  const group = mode === "move" ? clipsToMove(state, clip.id, selection, scope) : alone;
  const several = group.length > alone.length;
  // A clip outside the pages drawn has no element, and still moves on release.
  const others = group.slice(1).map((other) => ({
    clip: other,
    element: root.querySelector<HTMLElement>(`[data-clip-id="${other.id}"]`),
    strips: stripsOfClip(other.id),
  }));
  const strips = stripsOfClip(clip.id);
  const groupIds = new Set(group.map((c) => c.id));
  // The junctions between two clips that move keep their place on the cut.
  const chips = Object.values(mode === "move" ? state.junctions : {})
    .filter((j) => groupIds.has(j.leftClipId) && groupIds.has(j.rightClipId))
    .flatMap((j) => [...root.querySelectorAll<HTMLElement>(`[data-junction-id="${j.id}"]`)]);
  const durationOf = (id: string) =>
    media.pictureMeta(id)?.duration ?? media.getProbe(id)?.duration;
  const candidates = snapCandidates(
    state,
    compositionOf(state, state.tracks[clip.trackId]!).id,
    playback.getTime(),
    groupIds,
  );
  const homeLane = element.closest<HTMLElement>("[data-track-id]");
  const homeTop = homeLane?.getBoundingClientRect().top ?? 0;
  const homeKind = state.tracks[clip.trackId]?.kind;
  // Several clips stop together where the first of them reaches 0.
  const earliest = several ? clip.start - Math.min(...group.map((c) => c.start)) : 0;

  let pending: (() => void) | null = null;

  element.setPointerCapture(down.pointerId);
  element.style.zIndex = "10";
  for (const strip of strips) strip.style.zIndex = "10";

  /** Shows the line at the first of the edges that sits on a candidate, else hides it. */
  function showSnap(...edges: Micros[]): void {
    snapLine.setState({ at: edges.find((edge) => candidates.includes(edge)) ?? null });
  }

  function onMove(dx: number, _dy: number, e: PointerEvent): void {
    const delta: Micros = pxToTime(dx, pxPerSecond);

    if (mode === "move") {
      const start = Math.max(
        earliest,
        snapSpan(clip.start + delta, clip.duration, candidates, threshold),
      );
      const over = several
        ? undefined
        : laneDropTarget(laneBoxes(root), e.clientX, e.clientY, pxPerSecond)?.trackId;
      const targetTrackId = over && state.tracks[over]?.kind === homeKind ? over : clip.trackId;
      const targetLane = root.querySelector<HTMLElement>(`[data-track-id="${targetTrackId}"]`);
      const shift = start - clip.start;
      const landing = [{ ...clip, trackId: targetTrackId }, ...group.slice(1)];
      const valid = fits(state, landing, shift, kindOf);

      const offsetX = timeToPx(shift, pxPerSecond);
      const offsetY = (targetLane?.getBoundingClientRect().top ?? homeTop) - homeTop;
      element.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
      element.dataset.invalid = valid ? "false" : "true";
      for (const strip of strips) strip.style.transform = element.style.transform;
      for (const chip of chips) chip.style.transform = `translate(${offsetX}px, 0)`;
      showSnap(start, start + clip.duration);
      for (const { element: other, strips: otherStrips } of others) {
        for (const strip of otherStrips) strip.style.transform = `translate(${offsetX}px, 0)`;
        if (!other) continue;
        other.style.transform = `translate(${offsetX}px, 0)`;
        other.dataset.invalid = element.dataset.invalid;
      }
      // Sent also where it doesn't fit: the command refuses it and says why.
      pending = () =>
        several
          ? void bus.run(moveClips, {
              clipIds: group.map((c) => c.id),
              delta: shift,
              ...(soundOnly && { soundOnly }),
            })
          : void bus.run(moveClip, {
              clipId: clip.id,
              start,
              trackId: targetTrackId === clip.trackId ? undefined : targetTrackId,
              ...(soundOnly && { soundOnly }),
            });
      return;
    }

    const edge = mode === "trim-start" ? "start" : "end";
    const edgeTime = edge === "start" ? clip.start : clip.start + clip.duration;
    const to = Math.max(0, snapTime(edgeTime + delta, candidates, threshold));
    const shared = linkedTrimEdge(state, group, edge, to, durationOf);
    const show = (c: Clip, el: HTMLElement | null) => {
      if (!el) return;
      const next = clampTrim(c, edge, shared, trimLimits(state, c, durationOf, edge));
      el.style.left = `${timeToPx(next.start, pxPerSecond)}px`;
      el.style.width = `${timeToPx(next.duration, pxPerSecond)}px`;
      // The line follows the dragged clip's edge as clamped, not where the pointer asked.
      if (c === clip) showSnap(edge === "start" ? next.start : next.start + next.duration);
    };
    show(clip, element);
    for (const other of others) show(other.clip, other.element);
    pending = () =>
      void bus.run(trimClip, { clipId: clip.id, edge, time: to, ...(soundOnly && { soundOnly }) });
  }

  function putBack(): void {
    if (element.hasPointerCapture(down.pointerId)) element.releasePointerCapture(down.pointerId);
    // Restore the committed geometry as it is now: an undo or an agent may have changed it during
    // the hold. The command (if any) re-renders the clip.
    const { clips } = project.getState();
    const zoom = view.getState().pxPerSecond;
    element.style.zIndex = "";
    snapLine.setState({ at: null });
    for (const chip of chips) chip.style.transform = "";
    for (const strip of [...strips, ...others.flatMap((o) => o.strips)]) {
      strip.style.transform = "";
      strip.style.zIndex = "";
    }
    for (const { clip: held, element: el } of [{ clip, element }, ...others]) {
      const now = clips[held.id];
      if (!el || !now) continue;
      el.style.transform = "";
      el.style.left = `${timeToPx(now.start, zoom)}px`;
      el.style.width = `${timeToPx(now.duration, zoom)}px`;
      delete el.dataset.invalid;
    }
  }

  startDrag({
    event: down,
    onMove,
    onEnd(dragged) {
      putBack();
      if (dragged) pending?.();
      else onClick?.();
    },
    onCancel: putBack,
  });
}
