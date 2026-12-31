import type { TextMeasure } from "@/modules/element";
import type { TextPiece, TextUnit } from "../text.animation.types";
import type { TextLayout, TextStyle } from "../text.types";
import { leftEdges } from "./direction";
import { UNITS } from "./units";

/**
 * A layout cut into the pieces of a unit, in reading order: each lies where the whole line puts it. The
 * whole text is cut by line, since a piece is drawn in one go.
 */
export function piecesOf(
  layout: TextLayout,
  style: TextStyle,
  by: TextUnit,
  measure: TextMeasure,
): TextPiece[] {
  const width = (text: string) => measure(text, layout.font, style.letterSpacing);
  return layout.lines.flatMap(({ text: words, x, y }, line) => {
    const leftOf = leftEdges(words, width);
    const starts = UNITS.letter.parts(words).map(({ from }) => from);
    const pieces = UNITS[by].parts(words).map((part): TextPiece => {
      const to = part.from + part.text.length;
      const count = starts.filter((from) => from >= part.from && from < to).length;
      const left = x + leftOf(part);
      const letters = { from: 0, count };
      return { text: part.text, line, x: left, y, width: width(part.text), letters };
    });
    let from = 0;
    for (const { letters } of [...pieces].sort((a, b) => a.x - b.x)) {
      letters.from = from;
      from += letters.count;
    }
    return pieces;
  });
}
