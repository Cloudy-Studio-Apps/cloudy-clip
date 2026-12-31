/** What the animations of a text make of each of its pieces at a moment. */
import { clamp01, type Micros } from "@/core";
import type { MotionSpan } from "@/modules/project";
import type {
  PiecePose,
  TextAnimation,
  TextField,
  TextPiece,
  UnitMove,
} from "../text.animation.types";
import type { PiecePlan, PlacedUnit, UnitGroup, UnitPose } from "../text.draw.types";
import { MOMENTS, TEXT_FIELDS } from "./animations.moments";
import { UNITS } from "./units";

/** The pose of every piece that nothing moves, hides or cuts. */
export const AT_REST: PiecePose = { moves: [], opacity: 1, arrived: 1 };

/** The moves of a pose that carry a unit of this depth along: those of the units outside it. */
export const movesOutside = ({ moves }: PiecePose, depth: number): UnitMove[] =>
  moves.filter((move) => move.depth < depth);

/**
 * What the animations of one unit and pivot make of a unit `t` after the clip's start. With `reveal`, `y` is
 * in heights of the band, and a unit a whole one away is out of sight.
 */
export function unitPose(
  { size, bands }: Pick<PiecePlan, "size" | "bands">,
  { about, spread, depth }: PlacedUnit,
  movers: readonly { animation: TextAnimation; span: MotionSpan; places: number; place: number }[],
  t: Micros,
): UnitPose {
  const sums: Record<TextField, number> = {
    x: TEXT_FIELDS.x.rest,
    y: TEXT_FIELDS.y.rest,
    scale: TEXT_FIELDS.scale.rest,
    rotation: TEXT_FIELDS.rotation.rest,
    opacity: TEXT_FIELDS.opacity.rest,
    spread: TEXT_FIELDS.spread.rest,
  };
  const band = bands.length > 0 ? (bands[0]!.bottom - bands[0]!.top) / size : 1;
  let cut = false;
  let revealed = 1;
  for (const { animation, span, places, place } of movers) {
    const reveal = "reveal" in animation && animation.reveal === true;
    for (const channel of animation.channels) {
      const { field } = channel;
      const { rest, join } = TEXT_FIELDS[field];
      const value = MOMENTS[animation.when].value(animation, channel, { t, span, places, place });
      if (value === rest) continue;
      cut ||= reveal;
      const inBands = reveal && field === "y";
      if (inBands) {
        if (Math.abs(value) >= 1) sums.opacity = 0;
        // Past its place on the other side (a curve that overshoots) it is all the way in.
        revealed *= 1 - clamp01(value * Math.sign("away" in channel ? channel.away : value));
      }
      // A curve that overshoots would brighten a piece past what it is, or turn it negative.
      const held = field === "opacity" ? clamp01(value) : value;
      sums[field] = join(sums[field], inBands ? held * band : held);
    }
  }
  const x = (sums.x + sums.spread * spread) * size;
  const y = sums.y * size;
  const { scale, rotation, opacity } = sums;
  const still = x === 0 && y === 0 && scale === 1 && rotation === 0;
  return {
    opacity,
    revealed,
    cut,
    ...(!still && { move: { x, y, scale, rotation, about, depth } }),
  };
}

/** The pose of each unit of a group. */
function groupPoses(
  plan: PiecePlan,
  { units, movers }: UnitGroup,
  list: readonly TextAnimation[],
  spans: ReadonlyMap<string, MotionSpan>,
  t: Micros,
): UnitPose[] {
  const playing = movers.map(({ index, places, placeOf }) => {
    const animation = list[index]!;
    return { animation, span: spans.get(animation.id)!, places, placeOf, place: 0 };
  });
  return units.map((unit, u) => {
    for (const mover of playing) mover.place = mover.placeOf[u]!;
    return unitPose(plan, unit, playing, t);
  });
}

/**
 * The pose of each piece of `plan` `t` after the clip's start, given what it was made for (`list`) and when
 * each animation plays (`animationSpans`).
 */
export function posesAt(
  plan: PiecePlan,
  list: readonly TextAnimation[],
  spans: ReadonlyMap<string, MotionSpan>,
  t: Micros,
): Map<TextPiece, PiecePose> {
  const groups = plan.groups.map((group) => ({
    unitOf: group.unitOf,
    depth: UNITS[group.by].depth,
    poses: groupPoses(plan, group, list, spans, t),
  }));
  return new Map(
    plan.pieces.map((piece, i) => {
      const moves: UnitMove[] = [];
      let opacity = 1;
      let revealed = 1;
      const bands: NonNullable<PiecePose["bands"]>[number][] = [];
      for (const { unitOf, poses, depth } of groups) {
        const pose = poses[unitOf[i]!]!;
        if (pose.move) moves.push(pose.move);
        opacity *= pose.opacity;
        revealed *= pose.revealed;
        if (pose.cut) bands.push({ ...plan.bands[piece.line]!, depth });
      }
      if (moves.length === 0 && opacity === 1 && bands.length === 0) return [piece, AT_REST];
      const arrived = opacity * revealed;
      return [piece, { moves, opacity, arrived, ...(bands.length > 0 && { bands }) }];
    }),
  );
}
