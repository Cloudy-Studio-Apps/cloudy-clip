/** Where a text's typing cursor stands at a moment, and whether it is lit. */
import type { Micros } from "@/core";
import type { MotionSpan } from "@/modules/project";
import type { TextAnimation, TextEdgeAnimation } from "../text.animation.types";
import { textConfig } from "../text.config";
import type { CursorPlace, PiecePlan } from "../text.draw.types";
import { pieceSpan } from "./animations.pace";
import { UNITS } from "./units";

const { blink, after } = textConfig.animations.cursor;

/** When the cursor of a start and of an end shows, and which of their pieces are in. */
const CURSORS: Record<
  TextEdgeAnimation["when"],
  { shows(t: Micros, span: MotionSpan): boolean; isIn(t: Micros, piece: MotionSpan): boolean }
> = {
  start: { shows: (t, { to }) => t < to + after, isIn: (t, { from }) => t > from },
  end: { shows: (t, { from }) => t >= from, isIn: (t, { to }) => t < to },
};

/** Steady while letters come or go. Counted from them, so a split changes nothing. */
const isLit = (t: Micros, { from, to }: MotionSpan) =>
  Math.floor(Math.max(from - t, t - to, 0) / blink) % 2 === 0;

/** Where the cursor stands `t` after the clip's start: of those that show, the first in the list. */
export function cursorAt(
  { pieces, groups }: PiecePlan,
  list: readonly TextAnimation[],
  spans: ReadonlyMap<string, MotionSpan>,
  t: Micros,
): CursorPlace | undefined {
  const index = list.findIndex(
    (a) => "cursor" in a && a.cursor && CURSORS[a.when].shows(t, spans.get(a.id)!),
  );
  const animation = list[index] as TextEdgeAnimation | undefined;
  if (!animation || pieces.length === 0) return undefined;
  const span = spans.get(animation.id)!;
  if (!isLit(t, span)) return undefined;
  const group = groups.find(({ movers }) => movers.some((mover) => mover.index === index))!;
  const { places, placeOf } = group.movers.find((mover) => mover.index === index)!;
  const { isIn } = CURSORS[animation.when];
  const { depth } = UNITS[animation.by];
  const last = placeOf
    .map((place) => isIn(t, pieceSpan(span, places, place, animation.overlap)))
    .lastIndexOf(true);
  const unit = pieces.filter(
    (piece, i) => group.unitOf[i] === Math.max(last, 0) && !group.signs?.has(piece),
  );
  return last < 0
    ? { piece: unit[0]!, after: false, depth }
    : { piece: unit.at(-1)!, after: true, depth };
}
