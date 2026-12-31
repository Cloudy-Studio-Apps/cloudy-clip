/**
 * Where the parts of a line are when some of it is read from the right. The canvas lays lines out from the
 * left, so each stretch of such letters runs backwards in its own place, and the numbers in it forwards.
 */
import type { UnitPart } from "../text.animation.types";
import { textConfig } from "../text.config";
import { matches } from "./units";

const {
  arabic,
  others,
  arabicSigns,
  otherSigns,
  arabicDigits,
  besideDigits,
  betweenDigits,
  betweenPlainDigits,
} = textConfig.animations.rightToLeft;

const inScripts = (scripts: readonly string[]) => scripts.map((s) => `\\p{Script=${s}}`).join("");

/** Letters, by what they do to the numbers after them. */
const ARABIC = `(?![\\p{Nd}\\p{M}${arabicDigits}${besideDigits}])[${inScripts(arabic)}${arabicSigns}]`;
const OTHER = `[${inScripts(others)}${otherSigns}]`;
const RIGHT = `(?:${ARABIC}|${OTHER})`;
const LEFT = `(?!${RIGHT})\\p{L}`;
const NO_LETTER = `(?:(?!${RIGHT}|${LEFT}).)*`;

/**
 * A number, given its digits, what can be between two of them and what belongs to it on either side. None of
 * these patterns looks behind: the webview of macOS before 13.3 can't, and the app wouldn't start.
 */
const numberOf = (digit: string, between: string, beside?: string) => {
  const digits = `${digit}(?:[${between}](?=${digit}))?`;
  return beside ? `${beside}*(?=${digit})(?:${digits}|${beside})+` : `(?:${digits})+`;
};
const ARABIC_DIGIT = `[${arabicDigits}]`;
const PLAIN_DIGIT = `(?!${ARABIC_DIGIT}|${OTHER})\\p{Nd}`;
const PLAIN = numberOf(PLAIN_DIGIT, betweenDigits + betweenPlainDigits, `[${besideDigits}]`);

/** Numbers run forwards. After Arabic letters all are as Arabic ones, which signs beside them don't belong to. */
const ARABIC_NUMBER = numberOf(ARABIC_DIGIT, betweenDigits);
const AFTER_ARABIC = numberOf(`(?:${ARABIC_DIGIT}|${PLAIN_DIGIT})`, betweenDigits);
const AFTER_OTHER = `(?:${PLAIN}|${ARABIC_NUMBER})+`;

/** A letter with all up to the next one: what the letter is says which numbers follow it. */
const RUNS = new RegExp(`(?:(${ARABIC})|(${OTHER})|${LEFT})?${NO_LETTER}`, "gu");
const NUMBERS = {
  arabic: new RegExp(AFTER_ARABIC, "gu"),
  other: new RegExp(AFTER_OTHER, "gu"),
  /** After a letter read from the left, or none. */
  left: new RegExp(ARABIC_NUMBER, "gu"),
};

/** The numbers of a line that run forwards inside words read from the right. */
const numbersIn = (line: string): UnitPart[] =>
  Array.from(line.matchAll(RUNS)).flatMap(({ 0: run, 1: afterArabic, 2: afterOther, index }) =>
    matches(run, NUMBERS[afterArabic ? "arabic" : afterOther ? "other" : "left"]).map(
      ({ text, from }) => ({ text, from: index + from }),
    ),
  );

/** A letter read from the right, to the last number before the next letter. */
const TO_NUMBER = `(?:${ARABIC}(?:${NO_LETTER}${AFTER_ARABIC})?|${OTHER}(?:${NO_LETTER}${AFTER_OTHER})?)`;

/**
 * From a letter read from the right, or an Arabic number, to the last one, or number, before a letter read
 * from the left; its accents too.
 */
const STRETCH = new RegExp(
  `(?:${ARABIC_DIGIT}(?:${NO_LETTER}${ARABIC_NUMBER})?|${TO_NUMBER})(?:${NO_LETTER}${TO_NUMBER})*\\p{M}*`,
  "gu",
);
const STARTS_RIGHT = new RegExp(`^\\P{L}*${RIGHT}`, "u");
const ENDS_ARABIC = new RegExp(`${ARABIC}${NO_LETTER}$`, "u");

const endOf = ({ text, from }: UnitPart) => from + text.length;

/** Whether a line is read from the right: its first letter is. */
export const readsFromRight = (line: string): boolean => STARTS_RIGHT.test(line);

const holds = (part: UnitPart, stretch: UnitPart) =>
  part.from <= stretch.from && endOf(part) >= endOf(stretch);

/**
 * Parts of some words, each cut where a stretch read from the right starts or ends inside it and goes on
 * past it: the canvas sends the two sides to different places (the sign after the last word). One that has
 * all of the stretch stays whole.
 */
export function cutAtStretches(words: string, parts: readonly UnitPart[]): UnitPart[][] {
  const stretches = matches(words, STRETCH);
  if (stretches.length === 0) return parts.map((part) => [part]);
  return parts.map((part) => {
    const edges = stretches
      .filter((stretch) => !holds(part, stretch))
      .flatMap((stretch) => [stretch.from, endOf(stretch)])
      .filter((edge) => edge > part.from && edge < endOf(part));
    return [part.from, ...edges].map((from, i) => ({
      text: words.slice(from, edges[i] ?? endOf(part)),
      from,
    }));
  });
}

/** Of a part that was cut, the word itself and not a sign cut off it. */
export const bodyOf = (cuts: readonly UnitPart[]): UnitPart =>
  cuts.find(({ text }) => /[\p{L}\p{N}]/u.test(text)) ?? cuts[0]!;

/**
 * Where a part of `line` is, once cut at the stretches, by the widths `measure` gives: its left edge from the
 * line's own, and whether it is drawn as inside words read from the right, and after Arabic letters. Measured
 * with all that comes before it, so kerning is kept.
 */
export function placesIn(
  line: string,
  measure: (text: string) => number,
): (part: UnitPart) => { left: number; fromRight: boolean; afterArabic: boolean } {
  const end = (part: UnitPart) => measure(line.slice(0, endOf(part)));
  const start = (part: UnitPart) => end(part) - measure(part.text);
  const stretches = matches(line, STRETCH);
  const numbers = stretches.length > 0 ? numbersIn(line) : [];
  return (part) => {
    const stretch = stretches.find((s) => holds(s, part));
    if (!stretch || holds(part, stretch)) {
      return { left: start(part), fromRight: false, afterArabic: false };
    }
    const block = numbers.find((number) => holds(number, part)) ?? part;
    const left = start(stretch) + end(stretch) - end(block);
    return {
      left: left + start(part) - start(block),
      fromRight: true,
      afterArabic: ENDS_ARABIC.test(line.slice(0, part.from)),
    };
  };
}
