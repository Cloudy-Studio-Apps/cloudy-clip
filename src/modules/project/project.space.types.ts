/** Types of a clip in space: its values, and the matrices between its flat frame and the screen. */

/** How a clip's picture sits in space, about its pivot (`transform.x`, `transform.y`). All at 0 is flat. */
export interface ClipSpace {
  /** Degrees about the upright axis; above 0 the right edge comes closer. */
  turn: number;
  /** Degrees about the level axis; above 0 the top edge goes away, like a page lying back. */
  tilt: number;
  /** How far behind the flat frame the pivot is, in output pixels; under 0 it is in front. */
  depth: number;
}

/** A 3×3 matrix, row by row. */
export type Matrix3 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/**
 * Between a clip's flat frame (where `clipPlacement` puts its picture) and the screen, both in
 * output pixels from the frame's top left corner. Read them with `through`.
 */
export interface SpacePlace {
  /** Its third row at a flat point is the point's distance from the viewer in px (`distanceAt`). */
  toScreen: Matrix3;
  /** The way back; null when the card is seen from its edge. Its third row is no distance in px. */
  toFlat: Matrix3 | null;
}
