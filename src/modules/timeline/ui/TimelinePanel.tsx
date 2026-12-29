import { useMemo, useRef, type CSSProperties } from "react";
import { useStore } from "zustand";
import {
  ErrorBoundary,
  MICROS_PER_SECOND,
  useModule,
  usePoint,
  type Micros,
  type TimelineScopeName,
} from "@/core";
import { cn, ContextMenu } from "@/ui";
import {
  compositionContent,
  projectRef,
  useOpenComposition,
  type Clip,
  type TrackId,
} from "@/modules/project";
import {
  timelineDocks,
  timelineMenuItems,
  timelineOverlays,
  timelineTabs,
} from "../timeline.points";
import { timelineRef } from "../timeline.ref";
import { pxToTime, timeToPx } from "../logic/geometry";
import { clipInScope, inScope, trackInScope } from "../logic/scope";
import { rowsAbove, trackHeight } from "../timeline.layout";
import { timelineConfig } from "../timeline.config";
import type { TimelineLane, TrackFocus } from "../timeline.types";
import { useHeaderWidth } from "./header.width.hook";
import { usePanelScroller } from "./panel.scroller.hook";
import { MarksRow } from "./MarksRow";
import { Playhead } from "./Playhead";
import { TimelineScopeProvider } from "./scope.hook";
import { TrackFocusProvider } from "./track.focus.hook";
import { Ruler } from "./Ruler";
import { SnapLine } from "./SnapLine";
import { TimelineToolbar } from "./TimelineToolbar";
import { TrackInsert } from "./TrackInsert";
import { TimelineLanes } from "./TimelineLanes";

const NO_TRACKS: readonly TrackId[] = [];

/**
 * The timeline panel.
 *
 * Virtualized by pages: the visible area is split into viewport-wide pages and only clips in
 * the current page ± 1 are rendered. Scrolling re-renders only when crossing a page boundary,
 * so long timelines with many clips stay smooth.
 *
 * `scope` is what this timeline is for: `"all"` (the default) is the editor's, `"sound"` lists audio
 * tracks only and shows only what modules opted in with `scopes`. `focus` is a track the page keeps
 * in focus: its header is marked and scrolled into view, and a header click reports its track.
 * A sound-scope timeline has a marks row under the ruler (`MarksRow`) for markers and the loop.
 */
export function TimelinePanel({
  scope = "all",
  focus = null,
}: {
  scope?: TimelineScopeName;
  focus?: TrackFocus | null;
}) {
  const project = useModule(projectRef).store;
  const timeline = useModule(timelineRef);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pxPerSecond = useStore(timeline.view, (s) => s.pxPerSecond);
  const headerWidth = useHeaderWidth(scope);
  const tracksHidden = useStore(timeline.view, (s) => s.tracksHidden);
  const open = useOpenComposition();
  const trackOrder = open?.trackOrder ?? NO_TRACKS;
  const tracksById = useStore(project.api, (s) => s.tracks);
  const clipsById = useStore(project.api, (s) => s.clips);
  const content = useStore(project.api, (s) => (open ? compositionContent(s, open.id) : 0));
  const duration = Math.max(open?.duration ?? 0, content);
  const view = usePanelScroller(scrollRef, scope, headerWidth, pxPerSecond);
  const allOverlays = usePoint(timelineOverlays);
  const allTabs = usePoint(timelineTabs);
  const allMenus = usePoint(timelineMenuItems);
  const allDocks = usePoint(timelineDocks);
  const overlays = useMemo(
    () => allOverlays.filter((o) => inScope(o, scope)),
    [allOverlays, scope],
  );
  const tabs = useMemo(() => allTabs.filter((t) => inScope(t, scope)), [allTabs, scope]);
  const menus = useMemo(() => allMenus.filter((m) => inScope(m, scope)), [allMenus, scope]);
  const docks = useMemo(() => allDocks.filter((d) => inScope(d, scope)), [allDocks, scope]);

  const from: Micros = Math.max(0, pxToTime((view.page - 1) * view.pageWidth, pxPerSecond));
  const to: Micros = pxToTime((view.page + 2) * view.pageWidth, pxPerSecond);
  const contentWidth = Math.max(
    timeToPx(duration + timelineConfig.scroll.tailSeconds * MICROS_PER_SECOND, pxPerSecond),
    view.pageWidth,
  );

  const lanes = useMemo<TimelineLane[]>(
    () =>
      trackOrder.flatMap((id, index) => {
        const track = tracksById[id];
        if (!track || !trackInScope(track, scope, project.api.getState())) return [];
        const visible: Clip[] = [];
        for (const clipId of track.clipIds) {
          const clip = clipsById[clipId];
          if (!clip || !clipInScope(clip, scope)) continue;
          if (clip.start > to) break; // sorted by start
          if (clip.start + clip.duration >= from) visible.push(clip);
        }
        return [{ track, index, clips: visible }];
      }),
    [trackOrder, tracksById, clipsById, from, to, scope, project.api],
  );

  const last = lanes.at(-1);
  /** What the rows above the lanes take, with the scrollbar under them. */
  const rulerRoom = rowsAbove(scope) + timelineConfig.scroll.scrollbar;

  return (
    <TimelineScopeProvider value={scope}>
      <TrackFocusProvider value={focus}>
        {/* How hard a dock that yields grows, and the lanes beside it shrink to make its room. */}
        <section className="flex h-full flex-col [--dock-weight:1000]">
          <TimelineToolbar />
          {tabs.map(({ id, component: Tabs }) => (
            <ErrorBoundary key={id} name={id}>
              <Tabs />
            </ErrorBoundary>
          ))}
          <ContextMenu
            items={({ clientX, clientY }) => {
              const at = timeline.dropTarget(clientX, clientY);
              return menus.flatMap((menu) => menu.items(at));
            }}
          >
            <div
              ref={scrollRef}
              data-scroll="wide"
              data-timeline-scroller=""
              className={cn(
                "relative bg-lane",
                tracksHidden
                  ? "overflow-x-auto overflow-y-hidden"
                  : // A dock that gives way (`data-dock-yields`) leaves room for a whole first lane.
                    "flex-1 overflow-auto [section:has(>[data-dock-yields])_&]:basis-(--lane-room) [section:has(>[data-dock-yields])_&]:shrink-(--dock-weight)",
              )}
              style={
                tracksHidden
                  ? { height: rulerRoom }
                  : ({
                      // However short the timeline, the ruler shows.
                      minHeight: rulerRoom,
                      "--lane-room": `${
                        rulerRoom + trackHeight(scope === "sound" ? "audio" : "video")
                      }px`,
                    } as CSSProperties)
              }
            >
              <div
                data-timeline-content=""
                className="relative"
                style={{ width: headerWidth + contentWidth, minHeight: "100%" }}
              >
                <Ruler
                  pxPerSecond={pxPerSecond}
                  loop={scope !== "sound"}
                  from={from}
                  to={to}
                  width={contentWidth}
                />
                {scope === "sound" && <MarksRow pxPerSecond={pxPerSecond} width={contentWidth} />}
                {/* Room for the context row a module draws over it (the Subtitles page's). */}
                {scope === "subtitle" && (
                  <div aria-hidden style={{ height: timelineConfig.rows.context }} />
                )}
                <TimelineLanes
                  lanes={lanes}
                  scope={scope}
                  contentWidth={contentWidth}
                  pxPerSecond={pxPerSecond}
                  from={from}
                  to={to}
                  rootRef={scrollRef}
                />
                {open && last && <TrackInsert index={last.index + 1} above={last.track.kind} />}
                {open && content === 0 && (
                  <p
                    className="pointer-events-none absolute text-sm text-subtle-foreground"
                    style={{
                      left: headerWidth + timelineConfig.emptyHint.left,
                      top: timelineConfig.emptyHint.top,
                    }}
                  >
                    Drag media from the library onto a track to start editing.
                  </p>
                )}
                <SnapLine />
                <Playhead scrollRef={scrollRef} />
                {overlays.map(({ id, component: Overlay }) => (
                  <ErrorBoundary key={id} name={id}>
                    <Overlay />
                  </ErrorBoundary>
                ))}
              </div>
            </div>
          </ContextMenu>
          {docks.map(({ id, component: Dock }) => (
            <ErrorBoundary key={id} name={id}>
              <Dock />
            </ErrorBoundary>
          ))}
        </section>
      </TrackFocusProvider>
    </TimelineScopeProvider>
  );
}
