import type { KeyEase } from "../project.types";
import type { SegmentHandles } from "./ease/ease.types";

/**
 * Where a segment's two handles sit, `change` being how much its value changes (1 for a value that
 * isn't a number). Undefined for a curve without handles. Only `bezier` and `value` have them.
 */
export function segmentHandles(
  ease: KeyEase | undefined,
  change: number,
): SegmentHandles | undefined {
  if (ease?.kind === "value") {
    return { out: { x: ease.x1, v: ease.v1 }, in: { x: ease.x2, v: ease.v2 } };
  }
  if (ease?.kind !== "bezier") return undefined;
  return {
    out: { x: ease.x1, v: ease.y1 * change },
    in: { x: ease.x2, v: (ease.y2 - 1) * change },
  };
}
