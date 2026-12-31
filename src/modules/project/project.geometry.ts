import { radians } from "@/core";
import type {
  Clip,
  ClipFit,
  ClipComposite,
  ClipPlacement,
  ClipTransform,
  MotionAbout,
  PictureSize,
  ProjectFormat,
  Vec2,
} from "./project.types";

/** A clip that hasn't been moved: fitted and centered. */
export const IDENTITY_TRANSFORM: Readonly<ClipTransform> = Object.freeze({
  x: 0,
  y: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  rotation: 0,
  pivotX: 0,
  pivotY: 0,
});

/**
 * The clip's transform, or the identity when it has none, with `live` (an unsaved patch, such as a
 * panel slider mid-drag) merged over it. The saved transform may be partial (`animatedClip` writes
 * only the keyed fields); the rest comes from the identity. A `live` that isn't an object is ignored.
 */
export function clipTransform(clip: Clip, live?: Partial<ClipTransform>): ClipTransform {
  if (typeof live !== "object" || live === null) {
    return clip.transform === undefined
      ? IDENTITY_TRANSFORM
      : { ...IDENTITY_TRANSFORM, ...clip.transform };
  }
  return { ...IDENTITY_TRANSFORM, ...clip.transform, ...live };
}

/** How many times its size at a scale of 1 a transform makes a picture, on both axes together. */
export const transformScale = ({ scale, scaleX, scaleY, about }: ClipTransform): number =>
  scale * Math.sqrt(Math.abs(scaleX * scaleY)) * (about?.scale ?? 1);

/** A clip with no `composite`: Normal at 100%. */
export const IDENTITY_COMPOSITE: Readonly<ClipComposite> = Object.freeze({
  mode: "normal",
  opacity: 1,
});

/**
 * The clip's composite, with `live` (an unsaved patch) merged over it. The saved value may be
 * partial (`animatedClip` writes only the keyed fields); the rest comes from the identity.
 */
export function clipComposite(clip: Clip, live?: Partial<ClipComposite>): ClipComposite {
  return { ...IDENTITY_COMPOSITE, ...clip.composite, ...live };
}

/** Brings an angle in degrees into (-180, 180]. */
export function normalizeRotation(degrees: number): number {
  const turned = ((((degrees + 180) % 360) + 360) % 360) - 180;
  return turned === -180 ? 180 : turned;
}

/** A vector turned clockwise, in degrees. */
export function turned(x: number, y: number, degrees: number): Vec2 {
  const turn = radians(degrees);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

/** A placed picture grown and turned about a point of itself, which stays where it is. */
function grownAbout(placed: ClipPlacement, about: MotionAbout): ClipPlacement {
  const { scale } = about;
  const px = about.x * placed.width * (placed.flipX ? -1 : 1);
  const py = about.y * placed.height * (placed.flipY ? -1 : 1);
  const rotation = placed.rotation + about.rotation;
  const before = turned(px, py, placed.rotation);
  const after = turned(px * scale, py * scale, rotation);
  return {
    ...placed,
    cx: placed.cx + before.x - after.x,
    cy: placed.cy + before.y - after.y,
    width: placed.width * scale,
    height: placed.height * scale,
    rotation,
  };
}

/**
 * Where a picture of `source` size lands in the `format` frame with `transform` applied (the pivot
 * folded into its center, the flip into `flipX`/`flipY`), then grown and turned about the point motion
 * says (`about`). Used by the preview engine to draw and by the canvas tools to hit-test, so
 * both always agree.
 */
export function clipPlacement(
  format: ProjectFormat,
  source: PictureSize,
  transform: ClipTransform,
  fit: ClipFit = "contain",
): ClipPlacement {
  const fitted =
    fit === "contain" ? Math.min(format.width / source.width, format.height / source.height) : 1;
  const width = source.width * fitted * transform.scale * Math.abs(transform.scaleX);
  const height = source.height * fitted * transform.scale * Math.abs(transform.scaleY);
  const flipX = transform.scaleX < 0;
  const flipY = transform.scaleY < 0;
  // The pivot's offset from the picture's center, in its own (mirrored, unrotated) axes.
  const px = transform.pivotX * width * (flipX ? -1 : 1);
  const py = transform.pivotY * height * (flipY ? -1 : 1);
  const pivot = turned(px, py, transform.rotation);
  const placed: ClipPlacement = {
    cx: format.width / 2 + transform.x - pivot.x,
    cy: format.height / 2 + transform.y - pivot.y,
    width,
    height,
    rotation: transform.rotation,
    flipX,
    flipY,
  };
  return transform.about ? grownAbout(placed, transform.about) : placed;
}

/**
 * The transform without `about` that puts a picture of `source` size in the same place, to store a
 * moment of a clip's motion.
 */
export function plainTransform(
  format: ProjectFormat,
  source: PictureSize,
  transform: ClipTransform,
  fit?: ClipFit,
): ClipTransform {
  const { about, ...own } = transform;
  if (!about) return own;
  const plain = {
    ...own,
    scale: own.scale * about.scale,
    rotation: own.rotation + about.rotation,
  };
  const wanted = clipPlacement(format, source, transform, fit);
  const got = clipPlacement(format, source, plain, fit);
  return { ...plain, x: plain.x + wanted.cx - got.cx, y: plain.y + wanted.cy - got.cy };
}
