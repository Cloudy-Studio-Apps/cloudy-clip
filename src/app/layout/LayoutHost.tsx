import { useLayoutEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import {
  appOverlays,
  appPages,
  ErrorBoundary,
  layoutPanels,
  pagesRef,
  RegionHeight,
  useModule,
  usePoint,
  type LayoutSlot,
} from "@/core";
import { cn } from "@/ui";
import { TopBar } from "../top-bar/TopBar";
import { useAskedHeight } from "./asked.height.hook";
import type { ResizableArea } from "./layout.types";
import { LayoutRegion } from "./LayoutRegion";
import { clampSize, readPanelSizes, RESIZE_RULES } from "./layout.sizes";
import { PanelSlot } from "./PanelSlot";
import { ResizeHandle } from "./ResizeHandle";
import { SidePanels } from "./SidePanels";

/**
 * The editor layout: top bar; side panels (as rail tabs), the preview and the inspector; the
 * timeline below. Places the panels modules contribute to `layoutPanels`; each panel fails on
 * its own. The side panel, inspector and timeline can be resized by dragging their edges; until then
 * what sits in the timeline's region can ask for a height (`useRegionHeight`).
 * The 1px gaps over the border color draw the dividers.
 */
export function LayoutHost() {
  const gridRef = useRef<HTMLDivElement>(null);
  const askHeight = useAskedHeight(gridRef);
  const panels = usePoint(layoutPanels);
  const overlays = usePoint(appOverlays);
  const pages = usePoint(appPages);
  const active = useStore(useModule(pagesRef).store, (state) => state.active);
  const page = pages.find(({ id }) => id === active);
  const Page = page?.component;
  // Hidden, not unmounted: the editor is exactly as it was when you come back.
  const behind = Page ? "invisible" : undefined;
  const bySlot = useMemo(() => {
    const sorted = [...panels].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const of = (slot: LayoutSlot) => sorted.filter((panel) => panel.slot === slot);
    return {
      side: of("side"),
      main: of("main"),
      inspector: of("inspector"),
      bottom: of("bottom"),
    };
  }, [panels]);

  // Restore the sizes of the last session before the first paint.
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    for (const [area, size] of Object.entries(readPanelSizes())) {
      const rule = RESIZE_RULES[area as ResizableArea];
      grid.style.setProperty(rule.cssVar, `${clampSize(rule, size)}px`);
    }
  }, []);

  return (
    // Explicit track sizes (not content-based) so no panel's content can squeeze another.
    <div
      ref={gridRef}
      className="relative grid h-screen grid-cols-[var(--side-w,350px)_minmax(0,1fr)_var(--inspector-w,360px)] grid-rows-[48px_minmax(0,1fr)_var(--timeline-h,max(300px,var(--timeline-asked,0px)))] gap-px bg-border text-foreground"
    >
      <TopBar className="col-span-3" />
      <LayoutRegion
        className={behind}
        contentClassName="flex"
        handle={<ResizeHandle area="side" edge="right" gridRef={gridRef} />}
      >
        <SidePanels panels={bySlot.side} />
      </LayoutRegion>
      <LayoutRegion className={behind}>
        <PanelSlot panels={bySlot.main} />
      </LayoutRegion>
      <LayoutRegion
        className={behind}
        handle={<ResizeHandle area="inspector" edge="left" gridRef={gridRef} />}
      >
        <PanelSlot panels={bySlot.inspector} />
      </LayoutRegion>
      <LayoutRegion
        className={cn("col-span-3", behind)}
        handle={<ResizeHandle area="timeline" edge="top" gridRef={gridRef} />}
      >
        {/* A page over the editor takes back what was asked for. */}
        <RegionHeight value={Page ? null : askHeight}>
          <PanelSlot panels={bySlot.bottom} />
        </RegionHeight>
      </LayoutRegion>
      {page && Page && (
        // Out of the grid's flow, over the editor, which stays mounted underneath.
        <div className="absolute inset-0 z-30 col-span-3 row-start-2 row-end-4 min-h-0 bg-background">
          <ErrorBoundary name={page.id}>
            <Page />
          </ErrorBoundary>
        </div>
      )}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {overlays.map(({ id, component: Overlay }) => (
          <ErrorBoundary key={id} name={id}>
            <Overlay />
          </ErrorBoundary>
        ))}
      </div>
    </div>
  );
}
