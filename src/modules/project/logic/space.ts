/** Where a clip that turns, tilts or moves in depth lands on the screen: the one place for 3D math. */
import { radians } from "@/core";
import { projectConfig } from "../project.config";
import { turned } from "../project.geometry";
import type { ClipSpace, Matrix3, SpacePlace } from "../project.space.types";
import type { Clip, ClipTransform, ProjectFormat, Vec2 } from "../project.types";
import { isUnder } from "./key.paths";

const { lens, near, far, flat, edge } = projectConfig.space;

/** A clip that is flat in the frame. */
export const IDENTITY_SPACE: Readonly<ClipSpace> = Object.freeze({ turn: 0, tilt: 0, depth: 0 });

const FIELDS = Object.keys(IDENTITY_SPACE) as (keyof ClipSpace)[];

/**
 * The clip's place in space, with `live` (an unsaved patch) merged over it. The saved value may be
 * partial (`animatedClip` writes only the keyed fields); the rest is 0.
 */
export function clipSpace(clip: Clip, live?: Partial<ClipSpace>): ClipSpace {
  return { ...IDENTITY_SPACE, ...clip.space, ...live };
}

/** Whether any of the values takes a clip out of the flat frame. */
const leavesFrame = (space: Partial<ClipSpace>): boolean =>
  FIELDS.some((field) => Math.abs(space[field] ?? 0) >= flat);

/** The viewer's distance from the flat frame, in output px: what is in the frame shows at its own size. */
export function viewerDistance({ height }: ProjectFormat): number {
  return height / 2 / Math.tan(radians(lens) / 2);
}

/** A vector of the flat card, tilted and then turned; `z` goes away from the viewer. */
function leaned(u: number, v: number, { turn, tilt }: ClipSpace) {
  const { x: y, y: forward } = turned(v, 0, tilt);
  const { x, y: closer } = turned(u, forward, turn);
  return { x, y, z: -closer };
}

/** The adjugate: the inverse times the determinant. */
function adjugate([a, b, c, d, e, f, g, h, i]: Matrix3): Matrix3 {
  return [
    e * i - f * h,
    c * h - b * i,
    b * f - c * e,
    f * g - d * i,
    a * i - c * g,
    c * d - a * f,
    d * h - e * g,
    b * g - a * h,
    a * e - b * d,
  ];
}

/**
 * Where a clip's flat frame lands on the screen: turned and tilted about the pivot (`transform.x`,
 * `transform.y`), moved in depth and seen from `viewerDistance`. Undefined when the clip is flat: the
 * caller then does what it does without space.
 */
export function spacePlace(
  format: ProjectFormat,
  space: ClipSpace,
  transform: ClipTransform,
): SpacePlace | undefined {
  if (!leavesFrame(space)) return undefined;
  const f = viewerDistance(format);
  const [cx, cy] = [format.width / 2, format.height / 2];
  const { x: px, y: py } = transform;
  const distance = f + space.depth;
  const right = leaned(1, 0, space);
  const down = leaned(0, 1, space);
  /** A row from what it gives one px right, one px down and at the pivot, which isn't at the corner. */
  const row = (u: number, v: number, pivot: number) =>
    [u, v, pivot - u * (cx + px) - v * (cy + py)] as const;
  const toScreen: Matrix3 = [
    ...row(cx * right.z + f * right.x, cx * down.z + f * down.x, cx * distance + f * px),
    ...row(cy * right.z + f * right.y, cy * down.z + f * down.y, cy * distance + f * py),
    ...row(right.z, down.z, distance),
  ];

  const back = adjugate(toScreen);
  const determinant = toScreen[0] * back[0] + toScreen[1] * back[3] + toScreen[2] * back[6];
  // Over f² it is how far the viewer is from the card's plane; over the way to the pivot too, the cosine.
  const cosine = determinant / (f * f * Math.hypot(px, py, distance));
  // Not a number when the viewer is on the pivot: also nothing to see.
  if (!(Math.abs(cosine) > edge)) return { toScreen, toFlat: null };
  // The inverse's third row is 1 / w: what is past `far` or behind lands under `near`.
  const scale = (near * far) / determinant;
  return { toScreen, toFlat: back.map((value) => value * scale) as unknown as Matrix3 };
}

/** The third row at a point: with `toScreen`, a flat point's distance from the viewer in px, under 0 behind. */
export function distanceAt(matrix: Matrix3, { x, y }: Vec2): number {
  return matrix[6] * x + matrix[7] * y + matrix[8];
}

/**
 * A point through a matrix of a `SpacePlace`; null when the third row is under `projectConfig.space.near`.
 * - `toScreen`: that row is the distance `w`, so null means closer than `near` or behind the viewer.
 * - `toFlat`: that row is `near × far / w`, with the sign of `w`. A screen point past the card's horizon,
 *   whose flat point would be behind the viewer, has it under 0 and is null, as is one farther than
 *   `far`. The sliver between the viewer and `near` does come back, though `toScreen` refuses it.
 */
export function through(matrix: Matrix3, point: Vec2): Vec2 | null {
  const w = distanceAt(matrix, point);
  if (w < near) return null;
  const { x, y } = point;
  return {
    x: (matrix[0] * x + matrix[1] * y + matrix[2]) / w,
    y: (matrix[3] * x + matrix[4] * y + matrix[5]) / w,
  };
}

/**
 * The point of a clip's flat frame that shows at a point of the screen: the same one on a flat clip (no
 * `place`), null when the card is seen from its edge or the point is past its horizon.
 */
export function flatPoint(place: SpacePlace | undefined, point: Vec2): Vec2 | null {
  return place ? place.toFlat && through(place.toFlat, point) : point;
}

/**
 * Whether a clip has values, keys or motion in space at any time, so what depends on it doesn't change
 * on the frames where it is flat. Reads the saved clip.
 */
export function isInSpace({ space, animation, motion }: Clip): boolean {
  if (space && leavesFrame(space)) return true;
  const tracks = Object.entries(animation ?? {});
  if (tracks.some(([path, track]) => track.shared && isUnder(path, "space"))) return true;
  return [motion?.in, motion?.out, motion?.loop].some((block) =>
    block?.channels.some(({ field }) => field in IDENTITY_SPACE),
  );
}
