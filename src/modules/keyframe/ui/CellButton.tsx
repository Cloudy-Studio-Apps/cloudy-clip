import type { ComponentProps } from "react";
import { cn } from "@/ui";

/** The box a value sits in: as wide as its cell, whose font and color it takes. */
export function CellButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "h-5 w-full min-w-0 cursor-pointer truncate rounded-xs border border-border-strong bg-surface-sunken px-px text-right hover:border-ring disabled:cursor-default disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
