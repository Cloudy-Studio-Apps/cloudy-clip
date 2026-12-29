import type { ComponentProps } from "react";
import { cn } from "@/ui";

/** The box a value sits in: as wide as its cell, in the color its row takes from the keys. */
export function CellButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "h-5 w-full min-w-0 cursor-pointer truncate rounded-xs border border-border-strong bg-surface-sunken px-px text-right font-mono text-xs font-bold text-foreground hover:border-ring disabled:cursor-default disabled:opacity-50 group-data-[key-state=animated]/cell:text-on group-data-[key-state=on-key]/cell:text-mark",
        className,
      )}
      {...props}
    />
  );
}
