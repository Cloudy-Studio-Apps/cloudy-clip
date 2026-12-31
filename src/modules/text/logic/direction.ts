/**
 * Where the parts of a line are when some of it is read from the right. The canvas lays lines out from the
 * left, so each stretch of such letters runs backwards in its own place, and the numbers in it forwards.
 */
import type { UnitPart } from "../text.animation.types";
import { textConfig } from "../text.config";

const RIGHT = `[${textConfig.animations.rightToLeft.map((s) => `\\p{Script=${s}}`).join("")}]`;
const LEFT = `(?!${RIGHT})\\p{L}`;

/** From a letter read from the right to the last one, or number, before a letter read from the left. */
const STRETCH = new RegExp(`${RIGHT}(?:(?:(?!${LEFT}).)*(?:${RIGHT}|\\p{Nd}))?`, "gu");
const NUMBER = /\p{Nd}+(?:[.,:/]\p{Nd}+)*/gu;
const STARTS_RIGHT = new RegExp(`^\\P{L}*${RIGHT}`, "u");

const found = (line: string, pattern: RegExp): UnitPart[] =>
  Array.from(line.matchAll(pattern), ({ 0: text, index }) => ({ text, from: index }));

const endOf = ({ text, from }: UnitPart) => from + text.length;

/** Whether a line is read from the right: its first letter is. */
export const readsFromRight = (line: string): boolean => STARTS_RIGHT.test(line);

/**
 * The left edge of a part of `line`, from the line's own, by the widths `measure` gives. Measured with all
 * that comes before it, so kerning is kept.
 * shortcut: a word with a sign on the edge of a stretch is placed whole, where the canvas would send the sign
 * to the other end of the stretch. Lifted by asking the canvas for each letter's place, once webviews can say.
 */
export function leftEdges(
  line: string,
  measure: (text: string) => number,
): (part: UnitPart) => number {
  const end = (part: UnitPart) => measure(line.slice(0, endOf(part)));
  const start = (part: UnitPart) => end(part) - measure(part.text);
  const stretches = found(line, STRETCH);
  if (stretches.length === 0) return start;
  const numbers = found(line, NUMBER);
  return (part) => {
    const stretch = stretches.find((s) => part.from < endOf(s) && endOf(part) > s.from);
    const holds = stretch && part.from <= stretch.from && endOf(part) >= endOf(stretch);
    if (!stretch || holds) return start(part);
    const number = numbers.find((n) => n.from <= part.from && endOf(part) <= endOf(n));
    const block = number ?? part;
    const right = end(stretch);
    const left = start(stretch) + right - Math.min(end(block), right);
    return left + start(part) - start(block);
  };
}
