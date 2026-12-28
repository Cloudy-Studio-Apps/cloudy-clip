import { roundTo } from "@/core";
import { projectConfig } from "../project.config";
import type { KeyEase } from "../project.types";
import { goesForward } from "./ease/cubic";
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

/**
 * The curve these handles make on a segment that changes by `change`, the other half of
 * `segmentHandles`: a `bezier`, or a `value` curve when the value doesn't change.
 */
export function easeOfHandles(handles: SegmentHandles, change: number): KeyEase {
  const { decimals, zeroChange } = projectConfig.ease;
  // `|| 0`: a flat handle on a falling value would otherwise be saved as -0.
  const round = (n: number) => roundTo(n, decimals) || 0;
  const { out, in: into } = handles;
  // Rounding can push a pair on the limit past it, and the project file would refuse the curve.
  let x1 = round(out.x);
  let x2 = round(into.x);
  if (!goesForward(x1, x2) && goesForward(out.x, into.x)) [x1, x2] = [out.x, into.x];
  if (Math.abs(change) < zeroChange) {
    return {
      kind: "value",
      x1,
      v1: round(out.v),
      x2,
      v2: round(into.v),
    };
  }
  return {
    kind: "bezier",
    x1,
    y1: round(out.v / change),
    x2,
    y2: round(1 + into.v / change),
  };
}
