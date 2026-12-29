import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import type { NumberKeyField } from "@/modules/animation";
import type { KeyValue } from "@/modules/project";
import { startDrag, TypedField } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import type { ValueCellProps } from "../keyframe.cell.types";
import { draggedNumber, limitSteps, numberText, typedNumber } from "../logic/value";
import { CellButton } from "./CellButton";
import { useCellText } from "./cell.shown.hook";

const { pxPerStep, shiftSteps } = keyframeConfig.cell;

/** Keeps the click that ends a drag from what is under it, which would take it as a press of its own. */
function dropClick() {
  const done = new AbortController();
  const options = { capture: true, signal: done.signal };
  const drop = (event: Event) => {
    event.stopPropagation();
    done.abort();
  };
  window.addEventListener("click", drop, options);
  // Let go outside the window there is no click: the next press has its own.
  window.addEventListener("pointerdown", () => done.abort(), options);
}

/** A number: dragged sideways it changes by steps (Shift: ten at a time), pressed it opens a box to type in. */
export function NumberCell(props: ValueCellProps<NumberKeyField>) {
  const { field, onStart, onLive, onCommit, onCancel, disabled } = props;
  /** What the box opened with; null while it is closed. */
  const [typing, setTyping] = useState<string | null>(null);
  const isTyping = typing !== null;
  const { text, shown } = useCellText<HTMLButtonElement>(props);

  // A press elsewhere saves before it does its own work: on the ruler it moves the playhead first,
  // and leaves the box after.
  useEffect(() => {
    if (!isTyping) return;
    const leave = ({ target }: Event) => {
      const box = document.activeElement;
      if (box instanceof HTMLInputElement && box !== target) box.blur();
    };
    window.addEventListener("pointerdown", leave, true);
    return () => window.removeEventListener("pointerdown", leave, true);
  }, [isTyping]);

  // Left with Enter or Escape, the box gives the focus back to the button; a press elsewhere or Tab
  // takes it where it goes.
  const leftByKey = useRef(false);
  const onBoxKey = (event: KeyboardEvent) => {
    leftByKey.current = event.key === "Enter" || event.key === "Escape";
    // Or the same Enter would press the button.
    if (event.key === "Enter") event.preventDefault();
  };
  useLayoutEffect(() => {
    if (isTyping || !leftByKey.current) return;
    leftByKey.current = false;
    text.current?.focus();
  }, [isTyping, text]);

  const open = () => {
    onStart?.();
    const now = shown.read();
    setTyping(typeof now === "number" ? numberText(now, field.display) : "");
  };

  const drag = (event: PointerEvent) => {
    if (disabled || event.button !== 0 || typeof shown.read() !== "number") return;
    let start: KeyValue | undefined;
    let next: KeyValue | undefined;
    let steps = 0;
    let lastDx = 0;
    const cancel = () => {
      dropClick();
      shown.release();
      onCancel?.();
    };
    startDrag({
      event,
      perFrame: true,
      onMove(dx, _dy, { shiftKey }) {
        if (start === undefined) {
          onStart?.();
          start = shown.read();
        }
        if (typeof start !== "number") return;
        // Counted move by move, so Shift only changes what comes after it.
        const moved = ((dx - lastDx) / pxPerStep) * (shiftKey ? shiftSteps : 1);
        steps = limitSteps(start, steps + moved, field);
        lastDx = dx;
        next = draggedNumber(start, steps, field);
        shown.hold(next);
        onLive?.(next);
      },
      onEnd(dragged) {
        if (!dragged) return;
        if (next === undefined || next === start) return cancel();
        dropClick();
        shown.release();
        onCommit(next);
      },
      onCancel: cancel,
    });
  };

  return (
    <>
      {isTyping && (
        <span className="flex min-w-0" onKeyDownCapture={onBoxKey}>
          <TypedField
            label={field.label}
            value={typing}
            autoFocus
            className="!h-5 [&_input]:!text-xs"
            onCommit={(typed) => {
              const next = typedNumber(typed, field);
              if (next === undefined) return false;
              setTyping(null);
              onCommit(next);
              return true;
            }}
            onCancel={() => setTyping(null)}
          />
        </span>
      )}
      {/* Only hidden while typing: what it shows is written into it, not rendered. */}
      <CellButton
        ref={text}
        hidden={isTyping}
        title={`${field.label}: drag to change (Shift: faster), click to type`}
        disabled={disabled}
        className="cursor-ew-resize touch-none select-none"
        onPointerDown={drag}
        onClick={open}
      />
    </>
  );
}
