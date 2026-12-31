import type { TextMeasure } from "@/modules/element";
import type { TextPiece, TextUnit } from "../text.animation.types";
import type { TextLayout, TextStyle } from "../text.types";
import { bodyOf, cutAtStretches, placesIn } from "./direction";
import { UNITS } from "./units";

/**
 * A layout cut into the pieces of a unit, in reading order: each lies where the whole line puts it. The
 * whole text is cut by line, since a piece is drawn in one go. A sign the canvas parts from its word is a piece
 * of its own.
 */
export function piecesOf(
  layout: TextLayout,
  style: TextStyle,
  by: TextUnit,
  measure: TextMeasure,
): TextPiece[] {
  const width = (text: string) => measure(text, layout.font, style.letterSpacing);
  return layout.lines.flatMap(({ text: words, x, y }, line) => {
    const placeOf = placesIn(words, width);
    // Signs cut off a word that is one letter (Arabic) don't count apart from it.
    const starts = cutAtStretches(words, UNITS.letter.parts(words)).map(
      (cuts) => bodyOf(cuts).from,
    );
    const parts = cutAtStretches(words, UNITS[by].parts(words)).flat();
    const pieces = parts.map((part): TextPiece => {
      const to = part.from + part.text.length;
      const count = starts.filter((from) => from >= part.from && from < to).length;
      const { left, fromRight, afterArabic } = placeOf(part);
      const letters = { from: 0, count };
      return {
        text: part.text,
        line,
        from: part.from,
        x: x + left,
        y,
        width: width(part.text),
        letters,
        ...(fromRight && { fromRight }),
        ...(afterArabic && { afterArabic }),
      };
    });
    let from = 0;
    for (const { letters } of [...pieces].sort((a, b) => a.x - b.x)) {
      letters.from = from;
      from += letters.count;
    }
    return pieces;
  });
}
