/**
 * Where the parts of a line are when some of it is read from the right. The canvas lays lines out from the
 * left, so each stretch of such letters runs backwards in its own place, and the numbers in it forwards.
 */
import type { UnitPart } from "../text.animation.types";
import { textConfig } from "../text.config";
import { matches } from "./units";

const RIGHT = `[${textConfig.animations.rightToLeft.map((s) => `\\p{Script=${s}}`).join("")}]`;
const LEFT = `(?!${RIGHT})\\p{L}`;

/** From a letter read from the right to the last one, or number, before a letter read from the left. */
const STRETCH = new RegExp(`${RIGHT}(?:(?:(?!${LEFT}).)*(?:${RIGHT}|\\p{Nd}))?`, "gu");
const NUMBER = /\p{Nd}+(?:[.,:/]\p{Nd}+)*/gu;
const STARTS_RIGHT = new RegExp(`^\\P{L}*${RIGHT}`, "u");

const endOf = ({ text, from }: UnitPart) => from + text.length;

/** Whether a line is read from the right: its first letter is. */
export const readsFromRight = (line: string): boolean => STARTS_RIGHT.test(line);

/**
 * Where a part of `line` is, by the widths `measure` gives: its left edge from the line's own, and whether it
 * is drawn as inside words read from the right. Measured with all that comes before it, so kerning is kept.
 */
export function placesIn(
  line: string,
  measure: (text: string) => number,
): (part: UnitPart) => { left: number; fromRight: boolean } {
  const end = (part: UnitPart) => measure(line.slice(0, endOf(part)));
  const start = (part: UnitPart) => end(part) - measure(part.text);
  const stretches = matches(line, STRETCH);
  const numbers = stretches.length > 0 ? matches(line, NUMBER) : [];
  return (part) => {
    const stretch = stretches.find((s) => part.from < endOf(s) && endOf(part) > s.from);
    const holds = stretch && part.from <= stretch.from && endOf(part) >= endOf(stretch);
    if (!stretch || holds) return { left: start(part), fromRight: false };
    const number = numbers.find((n) => n.from <= part.from && endOf(part) <= endOf(n));
    const block = number ?? part;
    const right = end(stretch);
    // A sign past the stretch, which the canvas sends to its other end, stays with its word.
    const left = start(stretch) + right - Math.min(end(block), right);
    return {
      left: left + start(part) - start(block),
      fromRight: part.from >= stretch.from && endOf(part) <= endOf(stretch),
    };
  };
}
