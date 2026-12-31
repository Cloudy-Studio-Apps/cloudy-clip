import { expect, it } from "vitest";
import type { TextLayout, TextStyle } from "../text.types";
import { piecesOf } from "./pieces";

/**
 * Where the parts of lines with words read from the right are drawn. Every character is 1 wide, so a place is
 * how many characters are drawn to the left of it. `words` and `letters` list the places in the order the parts
 * are read, a sign drawn away from its word after it. They come from `fribidi --nopad --ltr --ltov`, not from
 * the code.
 */
const LINES = [
  {
    shows: "two Hebrew words: the first one read is on the right",
    line: "שלום עולם",
    words: [5, 0],
    letters: [8, 7, 6, 5, 3, 2, 1, 0],
  },
  {
    shows: "a sign that ends the line: at the right end, away from its word",
    line: "שלום עולם!",
    words: [5, 0, 9],
    letters: [8, 7, 6, 5, 3, 2, 1, 0, 9],
  },
  {
    shows: "a number and its % between Hebrew words: they run forwards, 5 then 0 then %",
    line: "הנחה של 50% היום",
    words: [12, 9, 5, 0],
    letters: [15, 14, 13, 12, 10, 9, 5, 6, 7, 3, 2, 1, 0],
  },
  {
    shows: "a currency before its number: it stays before it",
    line: "רק $50 היום",
    words: [9, 5, 0],
    letters: [10, 9, 5, 6, 7, 3, 2, 1, 0],
  },
  {
    shows: "Hebrew between Latin words: only the Hebrew ones change places",
    line: "abc שלום עולם def",
    words: [0, 9, 4, 14],
    letters: [0, 1, 2, 12, 11, 10, 9, 7, 6, 5, 4, 14, 15, 16],
  },
  {
    shows:
      "a number after an Arabic word: its % goes to its left; Arabic words aren't cut in letters",
    line: "خصم 50% اليوم",
    words: [10, 6, 0],
    letters: [10, 7, 8, 6, 0],
  },
  {
    shows: "Arabic digits, not cut in letters either; the % that ends the line is at its right end",
    line: "خصم ٥٠%",
    words: [3, 0, 6],
    letters: [3, 0, 6],
  },
  {
    shows: "the Arabic question mark counts as a letter: it stays with its word",
    line: "مرحبا يا عالم؟",
    words: [9, 6, 0],
    letters: [9, 6, 0],
  },
];

it.each(LINES)("$shows", ({ line, words, letters }) => {
  const layout = { font: "", lines: [{ text: line, x: 0, y: 0, width: line.length }] };
  const placesBy = (by: "word" | "letter") =>
    piecesOf(
      layout as unknown as TextLayout,
      { letterSpacing: 0 } as TextStyle,
      by,
      (text) => text.length,
    ).map(({ x }) => x);
  expect(placesBy("word")).toEqual(words);
  expect(placesBy("letter")).toEqual(letters);
});
