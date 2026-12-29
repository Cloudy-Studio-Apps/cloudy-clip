import { createStore } from "zustand/vanilla";
import type { ActorId, Micros, TimelineScopeName } from "@/core";
import type { ClipId, CompositionId, ProjectState } from "@/modules/project";
import { cutAtX } from "./logic/cut";
import { laneDropTarget } from "./logic/drop";
import { pxToTime, timeToPx } from "./logic/geometry";
import { headerWidthFor } from "./logic/scope";
import { timelineConfig } from "./timeline.config";
import type { ClipboardEntry, LaneBox, TimelineApi, TimelineViewState } from "./timeline.types";

/**
 * Creates the timeline view state (zoom and selection) of one kernel. `partners` gives a clip's
 * linked clips, which are selected with it; `lanes` gives the lanes on screen, for drops.
 */
export function createTimelineView(
  partners: (id: ClipId) => ClipId[] = () => [],
  lanes: () => LaneBox[] = () => [],
  project?: () => ProjectState,
  activeScope: () => TimelineScopeName | null = () => "all",
): TimelineApi {
  const view = createStore<TimelineViewState>()(() => ({
    pxPerSecond: timelineConfig.zoom.first,
    selection: [],
    junctionSelection: [],
    cutPreview: null,
    headerWidth: timelineConfig.header.width,
    soundUnlinkTold: false,
    tracksHidden: false,
    unsnapped: [],
  }));
  // One scrolling element per scope: the editor stays mounted under a page whose timeline has
  // its own, so each registers apart; scrolling and zooming act on the active page's.
  const scrollers = new Map<TimelineScopeName, HTMLElement>();
  const current = (): HTMLElement | undefined => scrollers.get(activeScope() ?? "all");
  const scrollListeners = new Set<() => void>();
  const places = new Map<CompositionId, { pxPerSecond: number; scrollLeft: number }>();
  const copied = new Map<ActorId, ClipboardEntry>();
  const setZoom = (pxPerSecond: number) => {
    const clamped = Math.min(
      timelineConfig.zoom.max,
      Math.max(timelineConfig.zoom.min, pxPerSecond),
    );
    view.setState({ pxPerSecond: clamped });
  };
  const header = () => headerWidthFor(activeScope() ?? "all", view.getState().headerWidth);
  /** Zooms with `time` (default the one there now) at `xOf` px from the start of the lanes. */
  const zoomKeeping = (
    xOf: (scroller: HTMLElement) => number,
    pxPerSecond: number,
    time?: Micros,
  ) => {
    const scroller = current();
    if (!scroller) return setZoom(pxPerSecond);
    const x = xOf(scroller);
    const kept = time ?? pxToTime(scroller.scrollLeft + x, view.getState().pxPerSecond);
    setZoom(pxPerSecond);
    scroller.scrollLeft = Math.max(0, timeToPx(kept, view.getState().pxPerSecond) - x);
  };
  const snapLine = createStore<{ at: Micros | null }>()(() => ({ at: null }));
  return {
    view,
    snapLine,
    clipboard: {
      get: (actor) => copied.get(actor),
      set: (actor, entry) => void copied.set(actor, { ...entry, copiedAt: performance.now() }),
    },
    drop: () => {},
    switchComposition(from, to) {
      if (from !== null) {
        const { pxPerSecond } = view.getState();
        places.set(from, { pxPerSecond, scrollLeft: current()?.scrollLeft ?? 0 });
      }
      const place = to === null ? undefined : places.get(to);
      view.setState({
        selection: [],
        junctionSelection: [],
        cutPreview: null,
        ...(place && { pxPerSecond: place.pxPerSecond }),
      });
      // After the new timeline has laid out, so its width can hold the old scroll.
      if (!current()) return;
      requestAnimationFrame(() => {
        const scroller = current();
        if (scroller) scroller.scrollLeft = place?.scrollLeft ?? 0;
      });
    },
    previewClipLength(id, duration) {
      const length = duration ?? project?.().clips[id]?.duration;
      if (length === undefined) return;
      const width = `${timeToPx(length, view.getState().pxPerSecond)}px`;
      const boxes = `[data-clip-id="${id}"], [data-strip-of="${id}"]`;
      for (const box of document.querySelectorAll<HTMLElement>(boxes)) box.style.width = width;
    },
    clipBox(id) {
      const clip = project?.().clips[id];
      const lane = clip && lanes().find((l) => l.trackId === clip.trackId);
      if (!clip || !lane) return null;
      const { pxPerSecond } = view.getState();
      return {
        left: lane.left + timeToPx(clip.start, pxPerSecond),
        right: lane.left + timeToPx(clip.start + clip.duration, pxPerSecond),
        top: lane.top,
        bottom: lane.bottom,
      };
    },
    panelBox() {
      const box = current()?.getBoundingClientRect();
      return box ? { left: box.left, top: box.top, right: box.right, bottom: box.bottom } : null;
    },
    onScroll(listener) {
      scrollListeners.add(listener);
      return () => scrollListeners.delete(listener);
    },
    scrollToTime(time) {
      const scroller = current();
      if (!scroller) return;
      const x = timeToPx(time, view.getState().pxPerSecond);
      const visible = scroller.clientWidth - header();
      if (
        x < scroller.scrollLeft ||
        x > scroller.scrollLeft + visible - timelineConfig.scroll.margin
      ) {
        scroller.scrollLeft = Math.max(0, x - timelineConfig.scroll.margin);
      }
    },
    activeScope,
    attachScroller(element, scope = "all") {
      scrollers.set(scope, element);
      const notify = () => scrollListeners.forEach((listener) => listener());
      element.addEventListener("scroll", notify, { passive: true });
      return () => {
        element.removeEventListener("scroll", notify);
        if (scrollers.get(scope) === element) scrollers.delete(scope);
      };
    },
    setZoom,
    setHeaderWidth(px) {
      const width = px ?? timelineConfig.header.width;
      if (view.getState().headerWidth !== width) view.setState({ headerWidth: width });
    },
    setTracksHidden(hidden) {
      if (view.getState().tracksHidden !== hidden) view.setState({ tracksHidden: hidden });
    },
    setSnap(scope, on) {
      const { unsnapped } = view.getState();
      if (unsnapped.includes(scope) !== on) return;
      view.setState({
        unsnapped: on ? unsnapped.filter((s) => s !== scope) : [...unsnapped, scope],
      });
    },
    scrollLeft: () => current()?.scrollLeft ?? 0,
    setScrollLeft(px) {
      const scroller = current();
      if (scroller) scroller.scrollLeft = Math.max(0, px);
    },
    zoomAt(clientX, pxPerSecond) {
      const x = clientX - (current()?.getBoundingClientRect().left ?? 0) - header();
      zoomKeeping(() => x, pxPerSecond);
    },
    zoomOn(time, pxPerSecond) {
      zoomKeeping(
        (scroller) => {
          const x = timeToPx(time, view.getState().pxPerSecond) - scroller.scrollLeft;
          const width = scroller.clientWidth - header();
          return x >= 0 && x <= width ? x : width / 2;
        },
        pxPerSecond,
        time,
      );
    },
    dropTarget(clientX, clientY) {
      return laneDropTarget(lanes(), clientX, clientY, view.getState().pxPerSecond);
    },
    cutTarget(clientX, clientY) {
      const lane = lanes().find((l) => clientY >= l.top && clientY < l.bottom);
      if (!lane || !project) return null;
      const x = clientX - lane.left;
      return (
        cutAtX(
          project(),
          lane.trackId,
          x,
          view.getState().pxPerSecond,
          timelineConfig.snap.cutPx,
        ) ?? null
      );
    },
    previewCut(preview) {
      view.setState({ cutPreview: preview });
    },
    selectJunction(id) {
      view.setState(
        id === null ? { junctionSelection: [] } : { junctionSelection: [id], selection: [] },
      );
    },
    selectClip(id, additive = false) {
      view.setState((s) => {
        if (id === null) return { selection: [], junctionSelection: [] };
        const group = [id, ...partners(id)];
        if (!additive) return { selection: group, junctionSelection: [] };
        return {
          junctionSelection: [],
          selection: s.selection.includes(id)
            ? s.selection.filter((c) => !group.includes(c))
            : [...s.selection, ...group.filter((c) => !s.selection.includes(c))],
        };
      });
    },
  };
}
