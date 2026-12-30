import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { projectRef } from "@/modules/project";
import { timelineRef } from "@/modules/timeline";
import { ContextMenu, type MenuPoint } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import type { KeyMenus } from "../keyframe.types";
import type { CurveSource, GraphState, ShownCurve } from "../keyframe.graph.types";
import type { GripScene, ReadoutHandle } from "../keyframe.grips.types";
import { previewEdit, timeEdit } from "../logic/edits";
import { gripAt } from "../logic/grips";
import { handleId } from "../logic/handles";
import { refId } from "../logic/picking";
import { withScales } from "../logic/scale";
import { GRAPH_VIEWS } from "../logic/views";
import { drawCurves } from "./curve.draw";
import { useCurvePointer } from "./curve.pointer.hook";
import { useCurveZoom } from "./curve.zoom.hook";
import { CurveReadout } from "./CurveReadout";
import { GraphBar } from "./GraphBar";
import { GRIPS } from "./grips";
import { PanelPlayhead } from "./PanelPlayhead";

interface CurveGraphProps {
  /** The curves on show (`curveSources`). */
  sources: readonly CurveSource[];
  menus: KeyMenus;
}

/**
 * The Curves view: one canvas with every shown curve. It redraws in an animation frame when the
 * project, the view, either zoom, the scroll, the size or the theme change, never per playback frame
 * (the playhead is DOM over it).
 */
export function CurveGraph({ sources, menus }: CurveGraphProps) {
  const { view } = useModule(keyframeRef);
  const timeline = useModule(timelineRef);
  const project = useModule(projectRef).store;
  const selection = useStore(view, (s) => s.selection);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const readout = useRef<ReadoutHandle>(null);
  const state = useRef<GraphState>({ sources: [], selected: new Set() });
  const redraw = useRef<() => void>(() => undefined);
  const schedule = useCallback(() => redraw.current(), []);

  const selected = useMemo(() => new Set(selection.map(refId)), [selection]);

  const current = useCallback((): ShownCurve[] => {
    const height = box.current?.clientHeight ?? 0;
    const { sources: list, preview } = state.current;
    const { nudged, graph, valueZoom } = view.getState();
    const shown = GRAPH_VIEWS[graph];
    if (preview) return withScales(preview.sources, height, shown, valueZoom, preview.frozen);
    const curves = withScales(list, height, shown, valueZoom);
    if (!nudged) return curves;
    // On the scales the keys have where they are, as a drag shows them.
    const frozen = new Map(curves.map((curve) => [curve.id, curve.scale]));
    const moved = previewEdit(list, timeEdit(nudged.keys, nudged.delta));
    return withScales(moved, height, shown, valueZoom, frozen);
  }, [view]);

  const scene = useCallback((): GripScene => {
    const { handle } = view.getState();
    return {
      curves: current(),
      pxPerSecond: timeline.view.getState().pxPerSecond,
      scrollLeft: timeline.scrollLeft(),
      width: box.current?.clientWidth ?? 0,
      height: box.current?.clientHeight ?? 0,
      selection: state.current.selected,
      picked: handle ? handleId(handle) : undefined,
      hovered: state.current.hovered,
    };
  }, [current, timeline, view]);

  const gripUnder = useCallback(({ clientX, clientY }: MenuPoint, now: GripScene) => {
    const element = canvas.current;
    if (!element) return undefined;
    const rect = element.getBoundingClientRect();
    return gripAt(now, GRIPS, clientX - rect.left, clientY - rect.top);
  }, []);

  /** Finds what is under the pointer now, for the cursor and the drawing. Whether it is another spot than before. */
  const look = useCallback(
    (now: GripScene): boolean => {
      const { pointer, hovered } = state.current;
      if (!pointer || !canvas.current) return false;
      const id = gripUnder(pointer, now)?.spot.id;
      canvas.current.style.cursor = id === undefined ? "" : "grab";
      state.current = { ...state.current, hovered: id };
      return id !== hovered;
    },
    [gripUnder],
  );

  // As soon as they change: a drag begins with what its press put on show.
  useLayoutEffect(() => {
    state.current = { ...state.current, sources, selected };
    redraw.current();
  }, [sources, selected]);

  useEffect(() => {
    const root = box.current;
    const element = canvas.current;
    if (!root || !element) return;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const width = root.clientWidth;
      const height = root.clientHeight;
      const ctx = element.getContext("2d");
      if (!ctx || width === 0 || height === 0) return;
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(width * dpr);
      const h = Math.round(height * dpr);
      if (element.width !== w || element.height !== h) {
        element.width = w;
        element.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const now = scene();
      // A scroll, a zoom or an edit moves the graph under a pointer that stays.
      look(now);
      drawCurves(ctx, { ...now, hovered: state.current.hovered });
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    redraw.current = request;
    const observer = new ResizeObserver(request);
    observer.observe(root);
    // The colors come from theme tokens, which change with `data-theme` on <html>.
    const theme = new MutationObserver(request);
    theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    // A canvas asks for the labels' font as it draws them, and doesn't draw again once it is there.
    document.fonts.addEventListener("loadingdone", request);
    const offs = [
      timeline.onScroll(request),
      timeline.view.subscribe(request),
      project.api.subscribe(request),
      view.subscribe(request),
    ];
    request();
    return () => {
      cancelAnimationFrame(frame);
      redraw.current = () => undefined;
      observer.disconnect();
      theme.disconnect();
      document.fonts.removeEventListener("loadingdone", request);
      for (const off of offs) off();
    };
  }, [view, timeline, project, scene, look]);

  useCurvePointer(canvas, box, state, scene, gripUnder, look, schedule, readout);
  useCurveZoom(box);

  /** The menu of what is under the pointer, which a right click takes as a press does; else the selection's. */
  const menu = (at: MenuPoint) => {
    view.setState({ handle: null });
    const hit = gripUnder(at, scene());
    if (hit?.grip.menu) {
      hit.grip.press(hit.spot, { view }, false);
      return hit.grip.menu(hit.spot, menus, at);
    }
    return selection.length > 0 ? menus.selection(at) : [];
  };

  return (
    <div className="relative flex min-w-0 flex-1">
      <ContextMenu items={menu} gap={keyframeConfig.menuGap}>
        <div ref={box} className="relative min-w-0 flex-1 overflow-hidden bg-surface-sunken">
          <canvas ref={canvas} className="absolute inset-0 size-full" />
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <PanelPlayhead />
          </div>
        </div>
      </ContextMenu>
      {/* Beside the graph's menu, not in it: a right click on a button or a picture isn't on a curve. */}
      <GraphBar />
      <CurveReadout ref={readout} />
    </div>
  );
}
