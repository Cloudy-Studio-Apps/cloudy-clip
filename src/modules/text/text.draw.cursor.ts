import { movesOutside } from "./logic/animations.pose";
import { readsFromRight } from "./logic/direction";
import { moved } from "./logic/matrix";
import { textConfig } from "./text.config";
import type { LinePaint, Matrix, PieceFrame } from "./text.draw.types";

/** Paints the typing cursor: a bar in the fill's paint. It goes where the units around its letters go, not with them. */
export function drawCursor(
  ctx: CanvasRenderingContext2D,
  { fill, size }: LinePaint,
  { plan, poses, cursor }: PieceFrame,
  base: Matrix,
): void {
  if (!cursor) return;
  const { piece, after, depth } = cursor;
  const width = textConfig.animations.cursor.width * size;
  const fromRight = readsFromRight(plan.layout.lines[piece.line]!.text);
  // Past the piece, or on the edge it will start from.
  const edge = after === fromRight ? piece.x : piece.x + piece.width;
  ctx.setTransform(...moved(base, movesOutside(poses.get(piece)!, depth)));
  ctx.globalAlpha = fill.opacity;
  ctx.fillStyle = fill.style;
  ctx.fillRect(fromRight ? edge - width : edge, piece.y - size / 2, width, size);
}
