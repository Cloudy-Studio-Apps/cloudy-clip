/** How sharp a card in space is painted, and which part of the frame it covers. */
import { clamp, lerp } from "@/core";
import type { PictureBox } from "@/modules/junction";
import {
  distanceAt,
  through,
  turned,
  type ClipPlacement,
  type Matrix3,
  type ProjectFormat,
  type SpacePlace,
  type Vec2,
} from "@/modules/project";
import { previewConfig } from "../preview.config";

const { most, least, steps, front } = previewConfig.card;

/** What of a flat shape is in front of the viewer: its corners there, and where its sides are cut. */
function inFront({ toScreen }: SpacePlace, corners: readonly Vec2[]): Vec2[] {
  return corners.flatMap((a, i) => {
    const b = corners[(i + 1) % corners.length]!;
    const [from, to] = [distanceAt(toScreen, a), distanceAt(toScreen, b)];
    const kept = from >= front ? [a] : [];
    if (from >= front === to >= front) return kept;
    const cut = (front - from) / (to - from);
    return [...kept, { x: lerp(a.x, b.x, cut), y: lerp(a.y, b.y, cut) }];
  });
}

/** How many times its size a flat px at a point is on screen, along the direction that grows most. */
function sizeAt(matrix: Matrix3, point: Vec2): number {
  const seen = through(matrix, point);
  if (!seen) return 0;
  const w = distanceAt(matrix, point);
  const a = matrix[0] - seen.x * matrix[6];
  const b = matrix[1] - seen.x * matrix[7];
  const c = matrix[3] - seen.y * matrix[6];
  const d = matrix[4] - seen.y * matrix[7];
  // The larger singular value of what a small step on the card becomes on screen.
  return (Math.hypot(a + d, b - c) + Math.hypot(a - d, b + c)) / (2 * w);
}

/**
 * Surface px per output px for the picture placed at `picture`: as large as the card is on screen where it is
 * largest, within `previewConfig.card`. In steps, so a card that moves keeps its canvases.
 */
export function cardScale(place: SpacePlace, picture: ClipPlacement): number {
  const { cx, cy, width, height, rotation } = picture;
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, y]) => {
    const corner = turned((x! * width) / 2, (y! * height) / 2, rotation);
    return { x: cx + corner.x, y: cy + corner.y };
  });
  const size = Math.max(0, ...inFront(place, corners).map((at) => sizeAt(place.toScreen, at)));
  return clamp(2 ** (Math.round(Math.log2(size) * steps) / steps), least, most);
}

/**
 * The part of the frame that `surface` (in output px of the flat frame) covers as a card, in whole canvas px;
 * null when none of it is in front of the viewer and inside the frame. `kx` and `ky` are canvas px per output px.
 */
export function cardBounds(
  place: SpacePlace,
  surface: PictureBox,
  format: ProjectFormat,
  kx: number,
  ky: number,
): PictureBox | null {
  const [right, bottom] = [surface.x + surface.width, surface.y + surface.height];
  const corners = [
    { x: surface.x, y: surface.y },
    { x: right, y: surface.y },
    { x: right, y: bottom },
    { x: surface.x, y: bottom },
  ];
  const seen = inFront(place, corners).flatMap((at) => through(place.toScreen, at) ?? []);
  if (seen.length === 0) return null;
  /** From where to where along one side of the canvas, with the half px its soft edge adds. */
  const span = (values: number[], k: number, side: number) => {
    const from = Math.max(0, Math.floor(Math.min(...values) * k - 0.5));
    const to = Math.min(Math.round(side * k), Math.ceil(Math.max(...values) * k + 0.5));
    return { from, length: to - from };
  };
  const across = span(
    seen.map(({ x }) => x),
    kx,
    format.width,
  );
  const down = span(
    seen.map(({ y }) => y),
    ky,
    format.height,
  );
  if (across.length <= 0 || down.length <= 0) return null;
  return { x: across.from, y: down.from, width: across.length, height: down.length };
}
