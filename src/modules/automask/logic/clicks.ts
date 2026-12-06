import type { AutoPrompt, ProjectFormat } from "@/modules/project";
import type { VisibleLayer } from "@/modules/transform";
import type { BoxInput, PointInput, Press } from "../automask.types";
import { fromSourcePoint } from "./picture";

/**
 * The whole prompt of a frame once `press` is added to what the frame already has (`existing`,
 * 0..1 of the picture): clicks and box in output px, as `automask.add` and `automask.setPrompt`
 * take them. A new box replaces the old one; a click is added to the clicks.
 */
export function withPress(
  format: ProjectFormat,
  layer: Pick<VisibleLayer, "source" | "transform">,
  existing: AutoPrompt | null,
  press: Press,
): { points: PointInput[]; box?: BoxInput } {
  const points: PointInput[] = (existing?.points ?? []).map((p) => ({
    ...fromSourcePoint(format, layer, p),
    include: p.include,
  }));
  let box: BoxInput | undefined;
  if (existing?.box) {
    const { x, y, width, height } = existing.box;
    const corners = [
      fromSourcePoint(format, layer, { x, y }),
      fromSourcePoint(format, layer, { x: x + width, y: y + height }),
    ];
    const [a, b] = corners as [{ x: number; y: number }, { x: number; y: number }];
    box = {
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      width: Math.abs(b.x - a.x),
      height: Math.abs(b.y - a.y),
    };
  }
  if (press.kind === "click") points.push({ x: press.x, y: press.y, include: press.include });
  else box = { x: press.x, y: press.y, width: press.width, height: press.height };
  return box ? { points, box } : { points };
}
