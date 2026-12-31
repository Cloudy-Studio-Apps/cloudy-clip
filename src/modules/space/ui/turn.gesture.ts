/** Drags the turn handle: live values while it moves, one command on release, Escape puts them back. */
import type { ClipSpace } from "@/modules/project";
import { startDrag } from "@/ui";
import { turnBy, turnedAngles } from "../logic/turn";
import type { TurnGestureOptions, TurnLive } from "../space.types";

/** Saves the angles that changed from `start`, as one undo step. */
export function commitTurn(live: TurnLive, start: ClipSpace, next: ClipSpace): void {
  // `commit` sends all that was input, also an angle that came back to where it was: drop that first.
  live.cancel();
  const space = turnedAngles(start, next);
  if (!space) return;
  live.input({ space });
  live.commit({ space });
}

/** Follows the pointer from a press on the handle; what it returns gives the drag up. */
export function startTurnGesture({
  down,
  start,
  live,
  moved,
  held,
}: TurnGestureOptions): () => void {
  let next = start;
  held(true);
  return startDrag({
    event: down,
    onMove(dx, dy, e) {
      next = turnBy(start, dx, dy, e.shiftKey);
      live.input({ space: { turn: next.turn, tilt: next.tilt } });
      moved();
    },
    onEnd() {
      held(false);
      commitTurn(live, start, next);
    },
    onCancel() {
      held(false);
      live.cancel();
      moved();
    },
  });
}
