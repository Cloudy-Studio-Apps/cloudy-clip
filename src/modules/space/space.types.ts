/** Types of the space module. */
import type { usePropsLive } from "@/modules/inspector";
import type { ClipSpace } from "@/modules/project";

/** The inspector's live editing of a clip's values: preview while moving, one command on release. */
export type TurnLive = ReturnType<typeof usePropsLive>;

/** What a drag of the turn handle needs. */
export interface TurnGestureOptions {
  down: PointerEvent;
  /** The clip's own place in space at the playhead, without what its motion adds. */
  start: ClipSpace;
  live: TurnLive;
  /** Called after each live value, to move the handle. */
  moved(): void;
  /** The drag takes the canvas, and gives it back. */
  held(taken: boolean): void;
}

/** The space module has nothing to call: its values are edited with `element.setProps`. */
export type SpaceApi = Record<string, never>;
