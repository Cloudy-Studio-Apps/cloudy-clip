import type { ReactNode } from "react";
import type { ProjectFormat } from "@/modules/project";

/** A drawing over the frame in a path's own space: output px from the frame's center. It takes no presses. */
export function FrameSvg({
  format: { width, height },
  children,
}: {
  format: ProjectFormat;
  children: ReactNode;
}) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
      viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}
      preserveAspectRatio="none"
    >
      {children}
    </svg>
  );
}
