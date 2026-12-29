import { useEffect, useState, type PointerEvent } from "react";
import type { NumberKeyField } from "@/modules/animation";
import { startDrag, TypedField } from "@/ui";
import type { ValueCellProps } from "../keyframe.types";
import { draggedNumber, numberText, typedNumber } from "../logic/value";
import { CellButton } from "./CellButton";
import { useCellText } from "./cell.shown.hook";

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

/** A number: dragged sideways it changes by steps, pressed it opens a box to type in. */
export function NumberCell(props: ValueCellProps<NumberKeyField>) {
  const { field, onLive, onCommit, onCancel, disabled } = props;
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

  const open = () => {
    const now = shown.read();
    setTyping(typeof now === "number" ? numberText(now, field.display) : "");
  };

  const drag = (event: PointerEvent) => {
    const start = shown.read();
    if (disabled || event.button !== 0 || typeof start !== "number") return;
    let next = start;
    const cancel = () => {
      dropClick();
      shown.release();
      onCancel?.();
    };
    startDrag({
      event,
      perFrame: true,
      onMove(dx) {
        next = draggedNumber(start, dx, field);
        shown.hold(next);
        onLive?.(next);
      },
      onEnd(dragged) {
        if (!dragged) return;
        if (next === start) return cancel();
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
      )}
      {/* Only hidden while typing: what it shows is written into it, not rendered. */}
      <CellButton
        ref={text}
        hidden={isTyping}
        title={`${field.label}: drag to change, click to type`}
        disabled={disabled}
        className="cursor-ew-resize touch-none select-none"
        onPointerDown={drag}
        onClick={open}
      />
    </>
  );
}
