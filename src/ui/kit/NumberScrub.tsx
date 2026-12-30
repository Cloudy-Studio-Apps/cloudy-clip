import { useEffect, useEffectEvent, useRef } from "react";
import { dropClick } from "../lib/drag";
import { toStep } from "./kit.number";

interface NumberScrubProps {
  prefix: string;
  /** The number when a drag starts. */
  read(): number;
  bounds: { min: number; max: number; step: number };
  /** How far it is dragged for one step, in px. */
  pxPerStep?: number;
  /** Fires each time the drag changes the number; no re-render happens while dragging. */
  onStep(value: number): void;
  /** A key press that drops the drag: the number goes back, and the press goes no further. */
  cancelsOn?(event: KeyboardEvent): boolean;
  /** Fires once, on release, or with the first number when the drag is dropped. */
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
  cancelsOn,
  resetTo,
}: NumberScrubProps) {
  const drag = useRef<{ x: number; start: number; last: number; moved?: true } | null>(null);
  const cancel = () => {
    const at = drag.current;
    drag.current = null;
    if (!at) return;
    if (at.moved) onStep(at.start);
    onEnd(at.start);
  };
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (!drag.current || !cancelsOn?.(event)) return;
    event.stopPropagation();
    dropClick();
    cancel();
  });
  const listens = cancelsOn !== undefined;
  useEffect(() => {
    if (!listens) return;
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [listens]);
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
        const steps = Math.round((event.clientX - at.x) / pxPerStep);
        // Back where it began it is the first number, also one between two steps.
        const next = steps === 0 ? at.start : toStep(at.start + steps * bounds.step, bounds);
        if (next === at.last) return;
        at.last = next;
        at.moved = true;
        onStep(next);
      }}
      onPointerUp={() => {
        const at = drag.current;
        drag.current = null;
        if (!at) return;
        // It would focus the box, which then keeps the shortcuts to itself.
        if (at.moved) dropClick();
        onEnd(at.last);
      }}
      onPointerCancel={cancel}
    >
      {prefix}
    </span>
  );
}
