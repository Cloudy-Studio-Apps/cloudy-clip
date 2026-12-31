/** Draws a text whose pieces move: per line all shadows, then all outlines, then all fills. */
import { AT_REST } from "./logic/animations.pose";
import { moved } from "./logic/matrix";
import { textConfig } from "./text.config";
import type { TextPiece } from "./text.animation.types";
import { drawCursor } from "./text.draw.cursor";
import { castingWords, castShadow, clearShadow, fillWords, strokeWords } from "./text.draw.line";
import { blendWords } from "./text.draw.scratch";
import type { DrawnWords, LinePaint, Matrix, PieceFrame, Scratch } from "./text.draw.types";

/** Whether two pieces that follow each other in the words are side by side on the line too. */
const besides = ({ letters: a }: TextPiece, { letters: b }: TextPiece) =>
  b.from === a.from + a.count || a.from === b.from + b.count;

/** What there is to paint of each line: pieces that are seen, those at rest next to each other as one. */
function drawnLines({ plan, poses }: PieceFrame, base: Matrix): DrawnWords[][] {
  const { layout, pieces, spots, joins } = plan;
  const lines = layout.lines.map((): DrawnWords[] => []);
  /** Where the words being joined start, and the last piece that joined them. */
  let run: { words: DrawnWords; from: number; last: TextPiece } | undefined;
  pieces.forEach((piece, i) => {
    const pose = poses.get(piece)!;
    const { from, to } = spots[i]!;
    const rests = joins && pose === AT_REST;
    if (rests && run && run.last.line === piece.line && besides(run.last, piece)) {
      const { words } = run;
      const right = Math.max(words.x + words.width, piece.x + piece.width);
      words.x = Math.min(words.x, piece.x);
      words.width = right - words.x;
      words.text = layout.lines[piece.line]!.text.slice(run.from, to);
      run.last = piece;
      return;
    }
    run = undefined;
    if (pose.opacity === 0) return;
    const { text, x, y, width } = piece;
    const { opacity, band } = pose;
    const matrix = pose.moves.length > 0 ? moved(base, pose.moves) : base;
    const words: DrawnWords = { text, x, y, width, matrix, opacity, ...(band && { band }) };
    lines[piece.line]!.push(words);
    if (rests) run = { words, from, last: piece };
  });
  return lines;
}

/**
 * Draws the pieces of a frame on a canvas that is ready for the text at rest, whose transform `base` is.
 * A letter never covers its neighbour, and no shadow falls on one: each is cast from off the canvas.
 */
export function drawPieces(
  ctx: CanvasRenderingContext2D,
  paint: LinePaint,
  frame: PieceFrame,
  scratch: Scratch,
): void {
  const { a, b, c, d, e, f } = ctx.getTransform();
  const base: Matrix = [a, b, c, d, e, f];
  const { canvas } = ctx;
  const away = textConfig.animations.offCanvas * (canvas.width + canvas.height);
  /** The same in px of the text: as wide as a band has to be. */
  const wide = away / Math.hypot(a, b);

  const each = (line: DrawnWords[], put: (words: DrawnWords) => void, shift = 0) => {
    for (const words of line) {
      const { band, matrix } = words;
      if (band) {
        ctx.save();
        ctx.setTransform(...base);
        ctx.beginPath();
        ctx.rect(-wide, band.top, 2 * wide, band.bottom - band.top);
        ctx.clip();
      }
      ctx.setTransform(matrix[0], matrix[1], matrix[2], matrix[3], matrix[4] - shift, matrix[5]);
      put(words);
      if (band) ctx.restore();
    }
  };
  const cast = castingWords(paint);
  const blended = ({ opacity }: DrawnWords) => paint.outline !== undefined && opacity < 1;

  for (const line of drawnLines(frame, base)) {
    if (paint.shadow) {
      castShadow(ctx, paint.shadow, away);
      each(line, (words) => cast(ctx, paint, words, words.opacity), away);
      clearShadow(ctx);
    }
    if (paint.outline) {
      each(line, (words) =>
        blended(words) ? blendWords(ctx, paint, words, scratch) : strokeWords(ctx, paint, words),
      );
    }
    const filled = line.filter((words) => !blended(words));
    each(filled, (words) => fillWords(ctx, paint, words, words.opacity));
  }
  drawCursor(ctx, paint, frame, base);
}
