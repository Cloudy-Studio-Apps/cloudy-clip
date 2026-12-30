import { useRef, useState } from "react";
import { cn } from "../lib/cn";
import { kitConfig } from "./kit.config";
import { toStep } from "./kit.number";
import { NumberScrub } from "./NumberScrub";

interface NumberFieldProps {
  /** Accessible name. */
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  /** Fires once, on Enter, blur or the end of a scrub, with a clamped number. */
  onChange(value: number): void;
  /** A typed number goes to the nearest step too, as a dragged one does. */
  stepped?: boolean;
  /** Drawn first: a short name ("X") that can be dragged to change the number. */
  prefix?: string;
  /** How far the prefix is dragged for one step, in px (1 when missing). */
  pxPerStep?: number;
  /** A key press that drops a drag of the prefix: `onInput`, then `onChange`, get the number it began with. */
  cancelsOn?(event: KeyboardEvent): boolean;
  /** A double click on the prefix puts the number back to this (the default value). */
  resetTo?: number;
  /** Fires on every step of a scrub (live preview). */
  onInput?(value: number): void;
  className?: string;
  /** Shown dimmed; nothing can be changed. */
  disabled?: boolean;
}

/** A compact number box that commits on Enter or blur and restores the value on bad input. */
export function NumberField({
  label,
  value,
  min = -Infinity,
  max = Infinity,
  step = 1,
  unit,
  onChange,
  stepped,
  prefix,
  pxPerStep,
  cancelsOn,
  resetTo,
  onInput,
  className,
  disabled,
}: NumberFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(String(value));
  }
  const scrubBounds = { min, max, step };
  const commit = (raw: string) => {
    const parsed = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(parsed)) return setText(String(value));
    // Left as it was, a number between two steps stays.
    const next =
      stepped && parsed !== value
        ? toStep(parsed, scrubBounds)
        : Math.min(max, Math.max(min, parsed));
    setText(String(next));
    if (next !== value) onChange(next);
  };
  const scrubbed = useRef(false);
  return (
    <label
      className={cn(
        "flex h-7 items-center gap-1 border-b border-border-strong px-0.5 focus-within:border-ring",
        disabled && "opacity-50",
        className,
      )}
    >
      {prefix !== undefined && !disabled && (
        <NumberScrub
          prefix={prefix}
          read={() => Number(input.current?.value ?? value)}
          bounds={scrubBounds}
          pxPerStep={pxPerStep}
          cancelsOn={cancelsOn}
          resetTo={resetTo}
          onStep={(next) => {
            scrubbed.current = true;
            if (input.current) input.current.value = String(next);
            onInput?.(next);
          }}
          onEnd={(next) => {
            const moved = scrubbed.current;
            scrubbed.current = false;
            // A scrub back to where it began still ends what `onInput` started.
            if (moved && onInput && next === value) return onChange(next);
            commit(String(next));
          }}
        />
      )}
      {prefix !== undefined && disabled && (
        <span className="font-mono text-2xs text-muted-foreground">{prefix}</span>
      )}
      <input
        ref={input}
        aria-label={label}
        inputMode="decimal"
        disabled={disabled}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          else if (event.key === "Escape") setText(String(value));
          else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            const steps = event.shiftKey ? kitConfig.number.shiftSteps : 1;
            const delta = (event.key === "ArrowUp" ? 1 : -1) * step * steps;
            commit(String(Math.round((Number(text) + delta) / step) * step));
          }
        }}
        className="min-w-0 flex-1 bg-transparent text-right font-mono text-[13px] font-bold text-foreground outline-none"
      />
      {unit && <span className="text-2xs text-muted-foreground">{unit}</span>}
    </label>
  );
}
