/** What a text in pieces keeps from frame to frame: its units, the orders over them and the bands of its lines. */
import type { TextMeasure } from "@/modules/element";
import type { TextAnimation, TextPiece, TextUnit, UnitPart } from "../text.animation.types";
import { textConfig } from "../text.config";
import type { PiecePlan, PlacedUnit, UnitGroup } from "../text.draw.types";
import type { TextAlign, TextLayout, TextStyle } from "../text.types";
import { bodyOf, cutAtStretches } from "./direction";
import { piecesOf } from "./pieces";
import { piecePlaces, UNITS } from "./units";

/** Where extra room between letters starts in a line: the share of it to the left of that point. */
const ANCHORS: Record<TextAlign, number> = { left: 0, center: 0.5, right: 1 };

/** The smallest unit any of these moves. Never larger than a line, which is drawn in one go. */
const finestOf = (list: readonly TextAnimation[]): TextUnit =>
  list.reduce<TextUnit>((by, a) => (UNITS[a.by].depth > UNITS[by].depth ? a.by : by), "line");

/** The part each start falls in; both in order. */
function partsAt(starts: readonly number[], parts: readonly UnitPart[]): number[] {
  let at = 0;
  return starts.map((start) => {
    while (at + 1 < parts.length && parts[at + 1]!.from <= start) at++;
    return at;
  });
}

/** The box around the pieces of a unit, the point it moves about and how far it is spread. */
function placed(
  pieces: readonly TextPiece[],
  lineLetters: readonly number[],
  { layout, align, animation }: { layout: TextLayout; align: TextAlign; animation: TextAnimation },
): PlacedUnit {
  const left = Math.min(...pieces.map(({ x }) => x));
  const right = Math.max(...pieces.map(({ x, width }) => x + width));
  const top = Math.min(...pieces.map(({ y }) => y)) - layout.lineHeight / 2;
  const bottom = Math.max(...pieces.map(({ y }) => y)) + layout.lineHeight / 2;
  const width = right - left;
  const height = bottom - top;
  const center = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const first = Math.min(...pieces.map(({ letters }) => letters.from));
  const last = Math.max(...pieces.map(({ letters: { from, count } }) => from + count - 1));
  const lineLast = Math.max(...pieces.map(({ line }) => lineLetters[line]!)) - 1;
  const anchor = ANCHORS[align];
  const { by, pivot } = animation;
  return {
    center,
    width,
    height,
    depth: UNITS[by].depth,
    about: { x: center.x + (pivot?.x ?? 0) * width, y: center.y + (pivot?.y ?? 0) * height },
    spread: first + anchor * (last - first) - anchor * lineLast,
  };
}

/** A laid-out text cut for what plays on it. Lengths, waits and values aren't in it: only units, orders and pivots. */
export function planOf(
  layout: TextLayout,
  style: TextStyle,
  list: readonly TextAnimation[],
  measure: TextMeasure,
): PiecePlan {
  const by = finestOf(list);
  const pieces = piecesOf(layout, style, by, measure);
  const words = layout.lines.map(({ text }) => text).join("\n");
  const starts = cutAtStretches(words, UNITS[by].parts(words))
    .flat()
    .map(({ from }) => from);
  const lineLetters = layout.lines.map(() => 0);
  for (const { line, letters } of pieces) lineLetters[line]! += letters.count;

  const groups = new Map<string, UnitGroup>();
  list.forEach((animation, index) => {
    const { id, by: unit, order, pivot } = animation;
    const key = `${unit} ${pivot?.x ?? 0} ${pivot?.y ?? 0}`;
    let group = groups.get(key);
    if (!group) {
      const parts = UNITS[unit].parts(words);
      const unitOf = partsAt(starts, parts);
      const bodies = cutAtStretches(words, parts).map(bodyOf);
      // A sign drawn far from its word moves with it, but doesn't shift the point it turns about.
      const inUnit: TextPiece[][] = [];
      const signs = new Set<TextPiece>();
      unitOf.forEach((u, i) => {
        const { text, from } = bodies[u]!;
        const isIn = starts[i]! >= from && starts[i]! < from + text.length;
        if (isIn) (inUnit[u] ??= []).push(pieces[i]!);
        else signs.add(pieces[i]!);
      });
      const units = inUnit.map((of) =>
        placed(of, lineLetters, { layout, align: style.align, animation }),
      );
      groups.set(
        key,
        (group = { by: unit, units, unitOf, movers: [], ...(signs.size > 0 && { signs }) }),
      );
    }
    const placeOf = piecePlaces(order, group.units.length, id);
    group.movers.push({ index, placeOf, places: Math.max(1, new Set(placeOf).size) });
  });

  let before = 0;
  const lineStarts = layout.lines.map(({ text }) => {
    const start = before;
    before += text.length + 1;
    return start;
  });
  const half = Math.max(layout.lineHeight, textConfig.animations.band * style.size) / 2;
  return {
    layout,
    size: style.size,
    pieces,
    spots: pieces.map(({ line, text }, i) => {
      const from = starts[i]! - lineStarts[line]!;
      return { from, to: from + text.length };
    }),
    groups: [...groups.values()].sort((a, b) => UNITS[a.by].depth - UNITS[b.by].depth),
    bands: layout.lines.map(({ y }) => ({ top: y - half, bottom: y + half })),
    joins: by !== "letter",
  };
}
