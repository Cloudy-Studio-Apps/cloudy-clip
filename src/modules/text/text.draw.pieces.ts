/** Draws a text whose pieces move: per line all shadows, then all outlines, then all fills. */
import { AT_REST, movesOutside } from "./logic/animations.pose";
import { moved } from "./logic/matrix";
import { textConfig } from "./text.config";
import type { TextPiece } from "./text.animation.types";
import { drawCursor } from "./text.draw.cursor";
import { fillWords, strokeWords } from "./text.draw.line";
import { putWords } from "./text.draw.put";
import { blendWords } from "./text.draw.scratch";
import { shadowWords } from "./text.draw.shadow";
import type { DrawnWords, LinePaint, Matrix, PieceFrame, Scratches } from "./text.draw.types";

/** Whether two pieces that follow each other in the words are side by side on the line too. */
const besides = ({ letters: a }: TextPiece, { letters: b }: TextPiece) =>
  b.from === a.from + a.count || a.from === b.from + b.count;

/**
 * What there is to paint of each line: pieces that are seen, those at rest next to each other as one. `wide` is
 * how far, in canvas px, a band has to go.
 */
function drawnLines({ plan, poses }: PieceFrame, base: Matrix, wide: number): DrawnWords[][] {
  const { layout, pieces, joins } = plan;
  const lines = layout.lines.map((): DrawnWords[] => []);
  /** Where the words being joined start, and the last piece that joined them. */
  let run: { words: DrawnWords; from: number; last: TextPiece } | undefined;
  for (const piece of pieces) {
    const pose = poses.get(piece)!;
    const { from } = piece;
    const rests = joins && pose === AT_REST;
    const goesOn =
      run?.last.line === piece.line &&
      run.last.fromRight === piece.fromRight &&
      besides(run.last, piece);
    if (rests && run && goesOn) {
      const { words } = run;
      const right = Math.max(words.x + words.width, piece.x + piece.width);
      words.x = Math.min(words.x, piece.x);
      words.width = right - words.x;
      words.text = layout.lines[piece.line]!.text.slice(run.from, from + piece.text.length);
      run.last = piece;
      continue;
    }
    run = undefined;
    if (pose.opacity === 0) continue;
    const { text, x, y, width, fromRight, afterArabic } = piece;
    const { opacity } = pose;
    const bands = (pose.bands ?? []).map(({ top, bottom, depth }) => {
      const at = moved(base, movesOutside(pose, depth));
      return { matrix: at, top, bottom, wide: wide / Math.hypot(at[0], at[1]) };
    });
    const matrix = pose.moves.length > 0 ? moved(base, pose.moves) : base;
    const words: DrawnWords = { text, x, y, width, matrix, opacity, bands };
    if (fromRight) words.fromRight = true;
    if (afterArabic) words.afterArabic = true;
    lines[piece.line]!.push(words);
    if (rests) run = { words, from, last: piece };
  }
  return lines;
}

/**
 * Draws the pieces of a frame on a canvas that is ready for the text at rest, whose transform `base` is.
 * A letter never covers its neighbour, and no shadow falls on one: a line casts one, before any of it is painted.
 */
export function drawPieces(
  ctx: CanvasRenderingContext2D,
  paint: LinePaint,
  frame: PieceFrame,
  scratches: Scratches,
): void {
  const { a, b, c, d, e, f } = ctx.getTransform();
  const base: Matrix = [a, b, c, d, e, f];
  const { canvas } = ctx;
  const wide = textConfig.animations.bandWide * (canvas.width + canvas.height);
  const blended = ({ opacity }: DrawnWords) => paint.outline !== undefined && opacity < 1;

  for (const line of drawnLines(frame, base, wide)) {
    shadowWords(ctx, paint, line, scratches);
    if (paint.outline) {
      putWords(ctx, line, (words) =>
        blended(words)
          ? blendWords(ctx, paint, words, scratches.picture)
          : strokeWords(ctx, paint, words),
      );
    }
    const filled = line.filter((words) => !blended(words));
    putWords(ctx, filled, (words) => fillWords(ctx, paint, words, words.opacity));
  }
  drawCursor(ctx, paint, frame, base);
}
