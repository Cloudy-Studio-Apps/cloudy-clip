import { useCallback, useEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { projectRef } from "@/modules/project";
import { timelineRef } from "@/modules/timeline";
import { ContextMenu, type MenuPoint } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import type { KeyMenus, PanelOwner } from "../keyframe.types";
import type { GraphState, ShownCurve } from "../keyframe.graph.types";
import type { GripScene } from "../keyframe.grips.types";
import { previewEdit, timeEdit } from "../logic/edits";
import { curveSources, withScales } from "../logic/graph";
import { gripAt } from "../logic/grips";
import { handleId } from "../logic/handles";
import { refId } from "../logic/picking";
import { drawCurves } from "./curve.draw";
import { useCurvePointer } from "./curve.pointer.hook";
import { GRIPS } from "./grips";
import { PanelPlayhead } from "./PanelPlayhead";

interface CurveGraphProps {
  rows: readonly PanelOwner[];
  menus: KeyMenus;
}

/**
 * The Curves view: one canvas with every shown curve. It redraws in an animation frame when the
 * project, the view, the zoom, the scroll, the size or the theme change, never per playback frame (the
 * playhead is DOM over it). With nothing shown it draws the primary row (or the first number row).
 */
export function CurveGraph({ rows, menus }: CurveGraphProps) {
  const { view } = useModule(keyframeRef);
  const timeline = useModule(timelineRef);
  const project = useModule(projectRef).store;
  const shown = useStore(view, (s) => s.shown);
  const primary = useStore(view, (s) => s.primary);
  const selection = useStore(view, (s) => s.selection);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef<GraphState>({ sources: [], selected: new Set() });
  const redraw = useRef<() => void>(() => undefined);
  const schedule = useCallback(() => redraw.current(), []);

  const sources = useMemo(() => curveSources(rows, shown, primary), [rows, shown, primary]);
  const selected = useMemo(() => new Set(selection.map(refId)), [selection]);

  const current = useCallback((): ShownCurve[] => {
    const height = box.current?.clientHeight ?? 0;
    const { sources: list, preview } = state.current;
    const { padding } = keyframeConfig.graph;
    if (preview) return withScales(preview.sources, height, padding, preview.frozen);
    const curves = withScales(list, height, padding);
    const { nudged } = view.getState();
    if (!nudged) return curves;
    // On the scales the keys have where they are, as a drag shows them.
    const frozen = new Map(curves.map((curve) => [curve.id, curve.scale]));
    const moved = previewEdit(list, timeEdit(nudged.keys, nudged.delta));
    return withScales(moved, height, padding, frozen);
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

  useEffect(() => {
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
      for (const off of offs) off();
    };
  }, [view, timeline, project, scene, look]);

  useCurvePointer(canvas, box, state, scene, gripUnder, look, schedule);

  /** The menu of what is under the pointer, which a right click takes as a press does; else the selection's. */
  const menu = (at: MenuPoint) => {
    view.setState({ handle: null });
    const hit = gripUnder(at, scene());
    if (hit?.grip.menu) {
      hit.grip.press(hit.spot, { view }, false);
      return hit.grip.menu(hit.spot, menus);
    }
    return selection.length > 0 ? menus.selection(at) : [];
  };

  return (
    <ContextMenu items={menu}>
      <div ref={box} className="relative min-w-0 flex-1 overflow-hidden bg-surface-sunken">
        <canvas ref={canvas} className="absolute inset-0 size-full" />
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <PanelPlayhead />
        </div>
      </div>
    </ContextMenu>
  );
}
