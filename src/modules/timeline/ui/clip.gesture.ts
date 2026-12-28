import type { CommandBus, Micros, PatchableStore } from "@/core";
import type { StoreApi } from "zustand/vanilla";
import { partnersOf, type Clip, type ProjectState, compositionOf } from "@/modules/project";
import type { MediaApi } from "@/modules/media";
import type { PlaybackClock } from "@/modules/preview";
import { startDrag } from "@/ui";
import { pxToTime, timeToPx } from "../logic/geometry";
import { clampTrim, findOverlap, snapSpan, snapTime } from "../logic/placement";
import { linkedTrimEdge, trimLimits } from "../logic/trim";
import { moveClip, trimClip } from "../timeline.commands";
import { timelineConfig } from "../timeline.config";
import type {
  ClipGestureMode,
  JunctionKindOf,
  SnapCandidates,
  TimelineApi,
  TimelineViewState,
} from "../timeline.types";

/** Picks the gesture from where the clip was grabbed. */
export function gestureMode(offsetX: number, width: number): ClipGestureMode {
  const handle = Math.min(timelineConfig.clip.trimHandle, width / timelineConfig.clip.trimShare);
  if (offsetX <= handle) return "trim-start";
  if (offsetX >= width - handle) return "trim-end";
  return "move";
}

/** Finds the lane under a screen y coordinate. */
function laneAt(root: HTMLElement, clientY: number): HTMLElement | null {
  for (const lane of root.querySelectorAll<HTMLElement>("[data-track-id]")) {
    const rect = lane.getBoundingClientRect();
    if (clientY >= rect.top && clientY < rect.bottom) return lane;
  }
  return null;
}

/**
 * Runs a move or trim gesture on a clip element. Feedback is applied directly to the element's
 * style (no React renders while dragging); exactly one command is sent on release, none on Escape,
 * which puts the clip back.
 */
export function startClipGesture(options: {
  bus: CommandBus;
  clip: Clip;
  element: HTMLElement;
  root: HTMLElement;
  down: PointerEvent;
  /** The timeline's view state (zoom). */
  view: StoreApi<TimelineViewState>;
  /** The playhead, a snap target. */
  playback: PlaybackClock;
  /** Media metadata, to clamp trims to the source length. */
  media: MediaApi;
  /** The project document, read for snapping and track kinds. */
  project: PatchableStore<ProjectState>;
  /** The junction kinds, so a move that resizes a joined overlap within limits stays valid. */
  kindOf: JunctionKindOf;
  /** Edit the sound alone: a linked sound is unlinked first and the picture stays (sound scope). */
  soundOnly?: boolean;
  /** Where the line at the snapped edge is shown (`timeline.snapLine`). */
  snapLine: TimelineApi["snapLine"];
  /** What the clip's edges snap to (`useSnapCandidates()`). */
  snapCandidates: SnapCandidates;
}): void {
  const { bus, clip, element, root, down, view, playback, media, project, kindOf } = options;
  const { snapCandidates, snapLine } = options;
  const soundOnly = options.soundOnly === true;
  const pxPerSecond = view.getState().pxPerSecond;
  const mode = gestureMode(down.offsetX, element.offsetWidth);
  const state = project.getState();
  const threshold = pxToTime(timelineConfig.snap.px, pxPerSecond);
  const stripsOfClip = (id: string) => [
    ...root.querySelectorAll<HTMLElement>(`[data-strip-of="${id}"]`),
  ];
  // Linked clips (a video's picture and sound) follow the dragged one, unless only the sound edits.
  const partners = (soundOnly ? [] : partnersOf(state, clip.id)).map((partner) => ({
    clip: partner,
    element: root.querySelector<HTMLElement>(`[data-clip-id="${partner.id}"]`),
    strips: stripsOfClip(partner.id),
  }));
  const strips = stripsOfClip(clip.id);
  const group = [clip, ...partners.map((p) => p.clip)];
  const groupIds = new Set(group.map((c) => c.id));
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
      const start = Math.max(0, snapSpan(clip.start + delta, clip.duration, candidates, threshold));
      const lane = laneAt(root, e.clientY);
      const laneTrackId = lane?.dataset.trackId;
      const targetTrackId =
        laneTrackId && state.tracks[laneTrackId]?.kind === homeKind ? laneTrackId : clip.trackId;
      const targetLane = targetTrackId === laneTrackId ? lane : homeLane;
      const shift = start - clip.start;
      const valid =
        !findOverlap(state, targetTrackId, start, clip.duration, groupIds, clip, kindOf) &&
        partners.every(
          ({ clip: p }) =>
            p.start + shift >= 0 &&
            !findOverlap(state, p.trackId, p.start + shift, p.duration, groupIds, p, kindOf),
        );

      const offsetX = timeToPx(shift, pxPerSecond);
      const offsetY = (targetLane?.getBoundingClientRect().top ?? homeTop) - homeTop;
      element.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
      element.dataset.invalid = valid ? "false" : "true";
      for (const strip of strips) strip.style.transform = element.style.transform;
      showSnap(start, start + clip.duration);
      for (const { element: partner, strips: partnerStrips } of partners) {
        for (const strip of partnerStrips) strip.style.transform = `translate(${offsetX}px, 0)`;
        if (!partner) continue;
        partner.style.transform = `translate(${offsetX}px, 0)`;
        partner.dataset.invalid = element.dataset.invalid;
      }
      // Sent also where it doesn't fit: the command refuses it and says why.
      pending = () =>
        void bus.run(moveClip, {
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
    for (const partner of partners) show(partner.clip, partner.element);
    pending = () =>
      void bus.run(trimClip, { clipId: clip.id, edge, time: to, ...(soundOnly && { soundOnly }) });
  }

  function putBack(): void {
    if (element.hasPointerCapture(down.pointerId)) element.releasePointerCapture(down.pointerId);
    // Restore the committed geometry; the command (if any) re-renders the clip.
    element.style.zIndex = "";
    snapLine.setState({ at: null });
    for (const strip of [...strips, ...partners.flatMap((p) => p.strips)]) {
      strip.style.transform = "";
      strip.style.zIndex = "";
    }
    for (const [c, el] of [
      [clip, element] as const,
      ...partners.map((p) => [p.clip, p.element] as const),
    ]) {
      if (!el) continue;
      el.style.transform = "";
      el.style.left = `${timeToPx(c.start, pxPerSecond)}px`;
      el.style.width = `${timeToPx(c.duration, pxPerSecond)}px`;
      delete el.dataset.invalid;
    }
  }

  startDrag({
    event: down,
    onMove,
    onEnd() {
      putBack();
      pending?.();
    },
    onCancel: putBack,
  });
}
