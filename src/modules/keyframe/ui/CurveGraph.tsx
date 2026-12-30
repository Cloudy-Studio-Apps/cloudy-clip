import { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { timelineRef } from "@/modules/timeline";
import { ContextMenu, type MenuPoint } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import type { PanelActions } from "../keyframe.actions.types";
import type { KeyMenus } from "../keyframe.types";
import type { CurveSource, GraphState, ShownCurve } from "../keyframe.graph.types";
import type { GripScene, ReadoutHandle, TagHandle } from "../keyframe.grips.types";
import { previewEdit } from "../logic/edits";
import { gripAt } from "../logic/grips";
import { handleId } from "../logic/handles";
import { refId } from "../logic/picking";
import { withScales } from "../logic/scale";
import { GRAPH_VIEWS } from "../logic/views";
import { drawCurves } from "./curve.draw";
import { lookUnder, useCurveHover } from "./curve.hover.hook";
import { useCurveLoop } from "./curve.loop.hook";
import { useCurvePointer } from "./curve.pointer.hook";
import { useCurveZoom } from "./curve.zoom.hook";
import { CurveReadout } from "./CurveReadout";
import { CurveTag } from "./CurveTag";
import { GraphBar } from "./GraphBar";
import { startPreview } from "./grip.drag";
import { GRIPS } from "./grips";
import { PanelPlayhead } from "./PanelPlayhead";

interface CurveGraphProps {
  /** The curves on show (`curveSources`). */
  sources: readonly CurveSource[];
  menus: KeyMenus;
  actions: PanelActions;
}

/**
 * The Curves view: one canvas with every shown curve, drawn by `useCurveLoop`, with the playhead and the
 * picked curve's name as DOM over it.
 */
export function CurveGraph({ sources, menus, actions }: CurveGraphProps) {
  const { view } = useModule(keyframeRef);
  const timeline = useModule(timelineRef);
  const selection = useStore(view, (s) => s.selection);
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const tag = useRef<TagHandle>(null);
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
    const moved = previewEdit(list, nudged.edit);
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

  const previewNumbers = useCallback(
    () => startPreview({ scene: scene(), state, redraw: schedule }),
    [scene, schedule],
  );

  const gripUnder = useCallback(({ clientX, clientY }: MenuPoint, now: GripScene) => {
    const element = canvas.current;
    if (!element) return undefined;
    const rect = element.getBoundingClientRect();
    return gripAt(now, GRIPS, clientX - rect.left, clientY - rect.top);
  }, []);

  const look = useCallback(
    (now: GripScene = scene()) =>
      lookUnder(canvas.current, layer.current, state, (at) => gripUnder(at, now)),
    [scene, gripUnder],
  );

  // As soon as they change: a drag begins with what its press put on show.
  useLayoutEffect(() => {
    state.current = { ...state.current, sources, selected };
    redraw.current();
  }, [sources, selected]);

  const paint = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      const now = scene();
      // A scroll, a zoom or an edit moves the graph under a pointer that stays.
      look(now);
      drawCurves(ctx, { ...now, hovered: state.current.hovered });
      tag.current?.place(now, state.current.preview?.edit);
    },
    [scene, look],
  );
  useCurveLoop(box, canvas, redraw, paint);

  useCurveHover(canvas, layer, state, look, schedule);
  useCurvePointer(canvas, box, state, scene, gripUnder, schedule, readout, actions);
  useCurveZoom(root);

  /**
   * The menu of what is under the pointer, which a right click takes as a press does; else the
   * selection's.
   */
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
    <div ref={root} className="relative flex min-w-0 flex-1">
      <ContextMenu items={menu} gap={keyframeConfig.menuGap}>
        <div ref={box} className="relative min-w-0 flex-1 overflow-hidden bg-surface-sunken">
          <canvas ref={canvas} className="absolute inset-0 size-full" />
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <PanelPlayhead />
          </div>
        </div>
      </ContextMenu>
      {/* Beside the graph's menu, not in it: a right click on a button or a picture isn't on a curve. */}
      <div ref={layer} className="pointer-events-none absolute inset-0 overflow-hidden">
        <CurveTag ref={tag} actions={actions} startPreview={previewNumbers} />
      </div>
      <GraphBar />
      <CurveReadout ref={readout} />
    </div>
  );
}
