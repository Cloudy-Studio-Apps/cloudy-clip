import { useImperativeHandle, useRef, type Ref } from "react";
import { createPortal } from "react-dom";
import { clamp } from "@/core";
import { keyframeConfig } from "../keyframe.config";
import type { ReadoutHandle } from "../keyframe.grips.types";

/**
 * What a drag on the graph is at, next to the pointer: over it, or under it at the top of the window, and
 * always inside the window. Written and moved in the DOM, so a drag renders nothing.
 */
export function CurveReadout({ ref }: { ref: Ref<ReadoutHandle> }) {
  const box = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    show(text, { clientX, clientY }) {
      const element = box.current;
      if (!element) return;
      element.textContent = text;
      element.hidden = false;
      const { readoutGap: gap, readoutEdge: edge } = keyframeConfig.graph;
      const { offsetWidth: width, offsetHeight: height } = element;
      const over = clientY - gap - height;
      const top = over < edge ? clientY + gap : over;
      element.style.left = `${clamp(clientX + gap, edge, window.innerWidth - width - edge)}px`;
      element.style.top = `${clamp(top, edge, window.innerHeight - height - edge)}px`;
    },
    hide() {
      if (box.current) box.current.hidden = true;
    },
  }));
  return createPortal(
    <div
      ref={box}
      hidden
      className="pointer-events-none fixed left-0 top-0 z-50 whitespace-pre rounded-xs border border-border-strong bg-muted px-2 py-0.5 font-mono text-sm text-foreground"
    />,
    document.body,
  );
}
