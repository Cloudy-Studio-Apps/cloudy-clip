import { useRef } from "react";
import { toStep } from "./kit.number";

interface NumberScrubProps {
  prefix: string;
  /** The number when a drag starts. */
  read(): number;
  bounds: { min: number; max: number; step: number };
  /** How far it is dragged for one step, in px. */
  pxPerStep?: number;
  /** Fires on every pixel moved; no re-render happens while dragging. */
  onStep(value: number): void;
  /** Fires once, on release. */
  onEnd(value: number): void;
  /** A double click on the label puts the number back to this (`onStep`, then `onEnd`). */
  resetTo?: number;
}

/** A short label that changes a number when dragged sideways (one step per pixel, or per `pxPerStep`); a double click resets it when `resetTo` is given. */
export function NumberScrub({
  prefix,
  read,
  bounds,
  pxPerStep = 1,
  onStep,
  onEnd,
  resetTo,
}: NumberScrubProps) {
  const drag = useRef<{ x: number; start: number; last: number } | null>(null);
  return (
    <span
      className="cursor-ew-resize touch-none select-none font-mono text-2xs font-semibold text-primary"
      title={resetTo === undefined ? "Drag to change" : "Drag to change, double-click to reset"}
      onDoubleClick={() => {
        if (resetTo === undefined) return;
        onStep(resetTo);
        onEnd(resetTo);
      }}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = read();
        drag.current = { x: event.clientX, start, last: start };
      }}
      onPointerMove={(event) => {
        const at = drag.current;
        if (!at) return;
        const steps = (event.clientX - at.x) / pxPerStep;
        at.last = toStep(at.start + steps * bounds.step, bounds);
        onStep(at.last);
      }}
      onPointerUp={() => {
        const at = drag.current;
        drag.current = null;
        if (at) onEnd(at.last);
      }}
      onPointerCancel={() => {
        const at = drag.current;
        drag.current = null;
        if (at) onEnd(at.start);
      }}
    >
      {prefix}
    </span>
  );
}
