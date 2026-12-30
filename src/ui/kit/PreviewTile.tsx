import type { RefObject } from "react";
import { cn } from "../lib/cn";

/** The canvas of a preview tile (see `usePreviewTile`): `width` × `height` pixels, as wide as its box. */
export function PreviewTile({
  canvasRef,
  width,
  height,
  className,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  width: number;
  height: number;
  className?: string;
}) {
  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={cn("block w-full bg-surface-sunken", className)}
    />
  );
}
