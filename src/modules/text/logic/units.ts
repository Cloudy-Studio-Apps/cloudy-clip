/** The units a text moves by: how each divides the words, and the places their pieces have in an order. */
import { PLACES, seededRandom } from "@/core";
import type { TextOrder, TextUnit, UnitKind, UnitPart } from "../text.animation.types";
import { textConfig } from "../text.config";

const graphemes =
  "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : undefined;

/** What a reader sees as letters; code points where the webview can't tell. */
const lettersOf = (word: string): string[] =>
  graphemes ? Array.from(graphemes.segment(word), ({ segment }) => segment) : [...word];

/** Letters of these scripts are drawn joined, so a word with one can't be taken apart. */
const JOINING = new RegExp(
  textConfig.animations.joining.map((script) => `\\p{Script=${script}}`).join("|"),
  "u",
);

/** The parts of some words a pattern finds. */
export const matches = (words: string, pattern: RegExp): UnitPart[] =>
  Array.from(words.matchAll(pattern), ({ 0: text, index }) => ({ text, from: index }));

const wordsOf = (words: string) => matches(words, /\S+/g);

/**
 * Each unit of a text, from the whole of it down to the letter. Spaces at the edges are in none, so the box
 * of a unit doesn't depend on how finely the text is cut.
 */
export const UNITS: Record<TextUnit, UnitKind> = {
  all: { depth: 0, parts: (words) => matches(words, /\S(?:[^]*\S)?/g) },
  line: { depth: 1, parts: (words) => matches(words, /\S(?:[^\n]*\S)?/g) },
  word: { depth: 2, parts: wordsOf },
  letter: {
    depth: 3,
    parts: (words) =>
      wordsOf(words).flatMap((word) => {
        if (JOINING.test(word.text)) return [word];
        let from = word.from;
        return lettersOf(word.text).map((text) => {
          const letter = { text, from };
          from += text.length;
          return letter;
        });
      }),
  },
};

/** The place in the order of each of `count` pieces. `random` is the same every time for an animation's id. */
export function piecePlaces(order: TextOrder, count: number, id: string): number[] {
  const random = seededRandom(id);
  // The index keeps two equal numbers apart.
  return PLACES[order](Array.from({ length: count }, (_, i) => `${random()}:${i}`));
}

/** How many places an order has for these words, as they are drawn (`displayText`): at least one. */
export function placesOf(words: string, by: TextUnit, order: TextOrder): number {
  // Which piece has which place doesn't matter here, so neither does the id.
  return Math.max(1, new Set(piecePlaces(order, UNITS[by].parts(words).length, "")).size);
}
