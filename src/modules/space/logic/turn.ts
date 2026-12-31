/** A drag of the turn handle as a clip's turn and tilt. */
import { inRange, type ClipSpace } from "@/modules/project";
import { transformConfig } from "@/modules/transform";
import { spaceConfig } from "../space.config";

const { degrees } = spaceConfig.drag;
const { shiftStep, max, fullTurn } = transformConfig.rotation;
const range = { min: -max, max, wrap: fullTurn };

/**
 * An angle after a drag of `px`, going on past a half turn as a keyed one does, and brought back by whole
 * turns only past the farthest the property takes. The group's `normalize` wraps an unkeyed one on saving.
 */
function dragged(angle: number, px: number, snap: boolean): number {
  // Untouched, it stays exactly as it was, so it isn't snapped either.
  if (px === 0 && !snap) return angle;
  const next = angle - px * degrees;
  return inRange(range, snap ? Math.round(next / shiftStep) * shiftStep : next);
}

/**
 * The card follows the pointer: `dx` to the right lowers `turn`, so the left edge comes closer, and `dy`
 * down lowers `tilt`, so the top does (screen px). `snap` snaps the angles themselves, not the change.
 */
export function turnBy(start: ClipSpace, dx: number, dy: number, snap: boolean): ClipSpace {
  return { ...start, turn: dragged(start.turn, dx, snap), tilt: dragged(start.tilt, dy, snap) };
}

/** The angles that differ, so an untouched one gets no key; undefined when neither does. */
export function turnedAngles(start: ClipSpace, next: ClipSpace): Partial<ClipSpace> | undefined {
  const changed = (["turn", "tilt"] as const).filter((field) => next[field] !== start[field]);
  if (changed.length === 0) return undefined;
  return Object.fromEntries(changed.map((field) => [field, next[field]]));
}
