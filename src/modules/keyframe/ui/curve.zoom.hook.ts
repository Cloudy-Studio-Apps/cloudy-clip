import { useEffect, type RefObject } from "react";
import { useModule } from "@/core";
import { wheelZoom } from "@/modules/timeline";
import { startDrag } from "@/ui";
import { keyframeRef } from "../keyframe.ref";
import { zoomedAt, zoomMoved } from "../logic/scale";

/**
 * Zooms and moves the graph's values: Alt and the wheel zoom around the pointer, and a drag with the
 * middle button moves them (Escape puts them back). Both write `view.valueZoom`, which the graph draws
 * without a render. `root` holds the graph and the buttons over it, so both work there too. The wheel waits
 * while a button is down, since a drag keeps the scales it began with.
 */
export function useCurveZoom(root: RefObject<HTMLElement | null>): void {
  const { view } = useModule(keyframeRef);

  useEffect(() => {
    const area = root.current;
    if (!area) return;

    const onWheel = (event: WheelEvent) => {
      // With Ctrl it is the timeline's (`usePanelScroll`).
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      if (event.buttons !== 0) return;
      const { top, height } = area.getBoundingClientRect();
      const by = wheelZoom(event.deltaY);
      view.setState(({ valueZoom }) => ({
        valueZoom: zoomedAt(valueZoom, event.clientY - top, by, height),
      }));
    };

    const onDown = (event: PointerEvent) => {
      if (event.button !== 1) return;
      const start = view.getState().valueZoom;
      const move = (dy: number) =>
        view.setState({ valueZoom: zoomMoved(start, dy, area.clientHeight) });
      const end = () => {
        area.style.cursor = "";
      };
      area.style.cursor = "grabbing";
      startDrag({
        event,
        threshold: 0,
        perFrame: true,
        onMove: (_dx, dy) => move(dy),
        onEnd: end,
        onCancel() {
          end();
          view.setState({ valueZoom: start });
        },
      });
    };
    // The webview's own middle press: scrolling by itself, and on Linux pasting what is selected. Not
    // stopped on `pointerdown`, after which WebKitGTK would send no `mousedown` to stop it on.
    const onMouseDown = (event: MouseEvent) => {
      if (event.button === 1) event.preventDefault();
    };

    area.addEventListener("wheel", onWheel, { passive: false });
    area.addEventListener("pointerdown", onDown);
    area.addEventListener("mousedown", onMouseDown);
    return () => {
      area.removeEventListener("wheel", onWheel);
      area.removeEventListener("pointerdown", onDown);
      area.removeEventListener("mousedown", onMouseDown);
    };
  }, [root, view]);
}
