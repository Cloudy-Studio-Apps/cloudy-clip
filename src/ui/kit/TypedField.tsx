import { useEffect, useRef } from "react";
import { cn } from "../lib/cn";

interface TypedFieldProps {
  /** Accessible name. */
  label: string;
  /** The text shown. */
  value: string;
  disabled?: boolean;
  /** Gets the typed text on Enter or blur, when it changed; false refuses it. */
  onCommit(text: string): boolean;
  /** The box was left with nothing saved: Escape, unchanged text or a refused one. */
  onCancel?(): void;
  /** Marks the box: its text can't be used. */
  invalid?: boolean;
  /** Takes focus with its text selected. */
  autoFocus?: boolean;
  className?: string;
}

/** A text box to type over a value. Escape or refused text puts the value back. */
export function TypedField({
  label,
  value,
  disabled,
  onCommit,
  onCancel,
  invalid,
  autoFocus,
  className,
}: TypedFieldProps) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (input.current) input.current.value = value;
  }, [value]);

  const commit = () => {
    const box = input.current;
    if (!box) return;
    const saved = box.value !== value && onCommit(box.value);
    // Also once saved: a new value comes with `value`, and one that came out the same doesn't.
    box.value = value;
    if (!saved) onCancel?.();
  };

  return (
    <label
      className={cn(
        "flex h-7 min-w-0 flex-1 items-center border-b border-border-strong px-0.5 focus-within:border-ring",
        invalid && "border-destructive focus-within:border-destructive",
        className,
      )}
    >
      <input
        ref={input}
        aria-label={label}
        aria-invalid={invalid}
        defaultValue={value}
        disabled={disabled}
        autoFocus={autoFocus}
        spellCheck={false}
        className="min-w-0 flex-1 bg-transparent text-right font-mono text-[13px] font-bold text-foreground outline-none disabled:opacity-50"
        onFocus={autoFocus ? (event) => event.currentTarget.select() : undefined}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            // Not for the popover or panel around the box.
            event.stopPropagation();
            event.currentTarget.value = value;
          } else if (event.key !== "Enter") return;
          event.currentTarget.blur();
        }}
      />
    </label>
  );
}
