/** How far a text paints past its box: its shadow, and where its animations take its pieces. */
import type { TextAnimation } from "../text.animation.types";
import { textConfig } from "../text.config";
import type { PiecePlan, PlacedUnit } from "../text.draw.types";
import type { TextStyle } from "../text.types";
import { unitPose } from "./animations.pose";
import { textPadding } from "./layout";
import { cornersIn, IDENTITY, moved } from "./matrix";

const { reachSteps } = textConfig.animations;

/** The widest and the narrowest of some units, as far spread as any: between them is every other one's reach. */
function extremes(units: readonly PlacedUnit[]): PlacedUnit[] {
  const [first] = units;
  if (!first) return [];
  const spread = Math.max(...units.map((unit) => Math.abs(unit.spread)));
  const widest = units.reduce((a, b) => (b.width > a.width ? b : a), first);
  const narrowest = units.reduce((a, b) => (b.width < a.width ? b : a), first);
  return [widest, narrowest].map((unit) => ({ ...unit, spread }));
}

/** How far past its own place an animation takes a unit, and how many times its size it gets. */
function taken(plan: PiecePlan, unit: PlacedUnit, animation: TextAnimation) {
  const { delay, duration } = animation;
  const span = { from: delay, to: delay + duration };
  const { center, width, height } = unit;
  const box = {
    left: center.x - width / 2,
    right: center.x + width / 2,
    top: center.y - height / 2,
    bottom: center.y + height / 2,
  };
  let past = 0;
  let scale = 1;
  for (let step = 0; step <= reachSteps; step++) {
    const t = delay + (duration * step) / reachSteps;
    const mover = { animation, span, places: 1, place: 0 };
    const { move, opacity, cut } = unitPose(plan, unit, [mover], t);
    if (!move || opacity === 0) continue;
    // One that is revealed can't leave its line.
    const seen = cut ? { ...move, y: 0 } : move;
    scale = Math.max(scale, seen.scale);
    for (const { x, y } of cornersIn(moved(IDENTITY, [seen]), box)) {
      past = Math.max(past, box.left - x, x - box.right, box.top - y, y - box.bottom);
    }
  }
  return { past, scale };
}

/** How far the pieces go, with `inner` px around each: what moves outside carries and scales what moves inside. */
function movedReach(plan: PiecePlan, list: readonly TextAnimation[], inner: number): number {
  return plan.groups.reduceRight((outer, { units, movers }) => {
    const ends = extremes(units);
    return movers.reduce((reach, { index }) => {
      const all = ends.map((unit) => taken(plan, unit, list[index]!));
      const scale = Math.max(1, ...all.map((one) => one.scale));
      return reach * scale + Math.max(0, ...all.map(({ past }) => past));
    }, outer);
  }, inner);
}

/**
 * How far a text paints past its box: from the words, a padding inside it, the outline or the cursor, what
 * `moving` does to the pieces, then the shadow.
 */
export function textOverflow(
  style: TextStyle,
  moving?: { plan: PiecePlan; list: readonly TextAnimation[] },
): number {
  const { shadow, outline } = style;
  const words = outline.enabled ? outline.width / 2 : 0;
  const typed = moving?.list.some((animation) => "cursor" in animation && animation.cursor);
  const bar = typed ? textConfig.animations.cursor.width * style.size : 0;
  const reach = moving ? movedReach(moving.plan, moving.list, Math.max(words, bar)) : words;
  const cast = shadow.enabled ? shadow.distance + shadow.blur * textConfig.defaults.blurReach : 0;
  return Math.max(0, reach + cast - textPadding(style));
}
