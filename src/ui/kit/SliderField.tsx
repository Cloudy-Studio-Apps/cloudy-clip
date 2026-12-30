import { useEffect, useEffectEvent, useRef } from "react";
import { NumberField } from "./NumberField";

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  /** Fires on every move of the thumb (live preview). */
  onInput(value: number): void;
  /** Fires once, on release or when a number is typed (one undo step). */
  onCommit(value: number): void;
  /** Shown dimmed; nothing can be changed. */
  disabled?: boolean;
  /** Leaves out the label, for a row that draws its own. */
  bare?: boolean;
  /** `log` spaces the line by ratios, for a value like speed, where 1 sits between 0.1 and 10. */
  scale?: "linear" | "log";
  /** A double click on the label puts the value back to this (`onInput`, then `onCommit`). */
  resetTo?: number;
  /** The most that can be typed, when it is more than the line goes to. */
  most?: number;
  /**
   * With it, Escape or losing the pointer mid-drag puts the value back and calls this, not
   * `onCommit`, and a drag that changed nothing commits nothing. It is also called when the slider is
   * taken away mid-drag.
   */
  onCancel?(): void;
  /** A word at each end of the line, for a value whose number doesn't say which way it goes. */
  ends?: readonly [string, string];
}

/**
 * A labelled range with a number box. Dragging calls `onInput` per move and `onCommit` once.
 * While dragging nothing re-renders: the range keeps its own value and the number box is written
 * straight to the DOM.
 */
export function SliderField({
  label,
  value,
  min,
  max,
  step,
  unit,
  onInput,
  onCommit,
  disabled,
  bare,
  scale = "linear",
  resetTo,
  most = max,
  onCancel,
  ends,
}: SliderFieldProps) {
  const log = scale === "log";
  const toLine = (next: number) => (log ? Math.log10(next) : next);
  const fromLine = (at: number) => (log ? Math.round(10 ** at * 100) / 100 : at);
  const range = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  /** The thumb has moved since it was pressed. */
  const moved = useRef(false);
  /** Escaped, the thumb still held: what it says until the release is ignored. */
  const cancelled = useRef(false);
  const unlisten = useRef<(() => void) | null>(null);

  const fill = (next: number) => {
    const share = (toLine(next) - toLine(min)) / (toLine(max) - toLine(min));
    range.current?.style.setProperty("--v", `${Math.min(share, 1) * 100}%`);
  };

  // Follow the saved value whenever the user isn't dragging.
  useEffect(() => {
    if (dragging.current || !range.current) return;
    range.current.value = String(toLine(value));
    fill(value);
  });

  const show = (next: number) => {
    const input = box.current?.querySelector("input");
    if (input) input.value = String(next);
    fill(next);
  };
  const putBack = () => {
    if (range.current) range.current.value = String(toLine(value));
    show(value);
  };
  const cancel = () => {
    if (!dragging.current) return;
    dragging.current = false;
    unlisten.current?.();
    putBack();
    onCancel?.();
  };
  const finish = (next: number) => {
    unlisten.current?.();
    if (cancelled.current) {
      cancelled.current = false;
      return putBack();
    }
    if (!dragging.current) return;
    dragging.current = false;
    // The range shows a value past its end or between steps as another one.
    if (onCancel && !moved.current) return putBack();
    show(next);
    onCommit(next);
  };
  const press = () => {
    dragging.current = true;
    moved.current = false;
    cancelled.current = false;
    if (!onCancel) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      cancelled.current = true;
      cancel();
    };
    window.addEventListener("keydown", onKey, true);
    unlisten.current = () => window.removeEventListener("keydown", onKey, true);
  };
  // Taken away with the thumb held (an edit from elsewhere removed its row): nothing else ends the drag.
  const leave = useEffectEvent(() => {
    unlisten.current?.();
    if (!dragging.current) return;
    dragging.current = false;
    onCancel?.();
  });
  useEffect(() => () => leave(), []);
  const lose = (event: { currentTarget: HTMLInputElement }) => {
    if (!onCancel) return finish(fromLine(Number(event.currentTarget.value)));
    cancel();
    // No release follows a lost pointer.
    cancelled.current = false;
  };

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      {!bare && (
        <span
          title={resetTo === undefined || disabled ? undefined : "Double-click to reset"}
          onDoubleClick={() => {
            if (resetTo === undefined || disabled) return;
            if (range.current) range.current.value = String(toLine(resetTo));
            show(resetTo);
            onInput(resetTo);
            onCommit(resetTo);
          }}
          className="w-[74px] shrink-0 text-base text-muted-foreground"
        >
          {label}
        </span>
      )}
      {ends && <span className="shrink-0 text-2xs text-muted-foreground">{ends[0]}</span>}
      <input
        ref={range}
        type="range"
        aria-label={label}
        min={toLine(min)}
        max={toLine(max)}
        step={log ? 0.001 : step}
        disabled={disabled}
        defaultValue={toLine(value)}
        onPointerDown={press}
        onChange={(event) => {
          if (cancelled.current) return putBack();
          moved.current = true;
          const next = fromLine(Number(event.target.value));
          show(next);
          onInput(next);
          // A keyboard nudge has no pointer press; commit it right away.
          if (!dragging.current) onCommit(next);
        }}
        onPointerUp={(event) => finish(fromLine(Number(event.currentTarget.value)))}
        onPointerCancel={lose}
        onBlur={lose}
        className="min-w-0 flex-1 cursor-pointer disabled:cursor-default disabled:opacity-50"
      />
      {ends && <span className="shrink-0 text-2xs text-muted-foreground">{ends[1]}</span>}
      <div ref={box} className="contents">
        <NumberField
          label={`${label} value`}
          value={value}
          min={min}
          max={most}
          step={step}
          unit={unit}
          disabled={disabled}
          onChange={(next) => {
            if (range.current) range.current.value = String(toLine(next));
            fill(next);
            onInput(next);
            onCommit(next);
          }}
          className="w-16"
        />
      </div>
    </div>
  );
}
