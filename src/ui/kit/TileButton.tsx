import type { ComponentProps } from "react";
import { cn } from "../lib/cn";
import { tileRing } from "./tile.ring";

/** A tile to pick: a picture (`children`), ringed when `on`, over its name. */
export function TileButton({
  name,
  on,
  className,
  children,
  ...button
}: Omit<ComponentProps<"button">, "name"> & { name: string; on: boolean }) {
  return (
    <button
      type="button"
      className={cn("flex flex-col gap-1 text-left", tileRing(on), className)}
      {...button}
    >
      {children}
      <span
        className={cn("truncate text-sm", on ? "font-bold text-mark" : "text-muted-foreground")}
      >
        {name}
      </span>
    </button>
  );
}
