import type { ReactNode } from "react";
import { cn } from "@/ui";

interface PictureButtonProps {
  label: string;
  /** The tooltip. */
  title: string;
  on: boolean;
  disabled?: boolean;
  /** Keeps a disabled one in reach of the keyboard and the pointer, for its menu. */
  reachable?: boolean;
  onPress(): void;
  /**
   * `tile` (the default) in a menu or a popover, `strip` on the strip, where a short panel hides
   * the name.
   */
  look?: "tile" | "strip";
  /** The picture. */
  children: ReactNode;
}

const LOOKS = {
  tile: {
    button:
      // Hover leaves the border: a blue one is only what is on, and the ring only what has the keyboard.
      "rounded-sm px-1 pb-0.5 pt-1 not-aria-disabled:hover:text-foreground aria-disabled:opacity-45",
    on: "border-on bg-primary-soft text-foreground",
    off: "border-border-strong bg-background text-muted-foreground not-aria-disabled:hover:bg-hover",
    drawing: { on: "text-on", off: "text-border-strong" },
    name: "text-2xs",
  },
  strip: {
    button:
      "rounded-xs px-1.5 pb-0.5 [[data-compact]_&]:pb-0 hover:bg-hover hover:text-foreground aria-disabled:opacity-35 aria-disabled:hover:bg-transparent",
    on: "border-mark text-foreground",
    off: "border-transparent text-muted-foreground",
    drawing: { on: "", off: "" },
    name: "text-2xs leading-3 [[data-compact]_&]:sr-only",
  },
};

/** A picture with its name under it that is on or off. */
export function PictureButton({
  label,
  title,
  on,
  disabled,
  reachable,
  onPress,
  look = "tile",
  children,
}: PictureButtonProps) {
  const looks = LOOKS[look];
  const state = on ? "on" : "off";
  return (
    <button
      type="button"
      disabled={disabled && !reachable}
      aria-disabled={disabled || undefined}
      title={title}
      aria-pressed={on}
      className={cn(
        "flex shrink-0 cursor-pointer flex-col items-center border aria-disabled:cursor-default",
        looks.button,
        looks[state],
      )}
      onClick={() => !disabled && onPress()}
    >
      <span className={looks.drawing[state]}>{children}</span>
      <span className={looks.name}>{label}</span>
    </button>
  );
}
