import { KEY_PATHS, scaleTrack } from "@/modules/project";
import type { ClipFit, ClipSpace, ClipTransform, KeyTrack, ProjectFormat } from "@/modules/project";

/**
 * What a resize multiplies every card's depth by: the height's ratio, since the viewer's distance is
 * a share of the height. Also for a picture that follows the frame.
 */
export function depthFactors(before: ProjectFormat, after: ProjectFormat) {
  return { [KEY_PATHS.depth]: after.height / before.height };
}

/** `depthFactors` and those of a picture's transform, which a picture following the frame doesn't need. */
export function pictureFactors(fit: ClipFit, before: ProjectFormat, after: ProjectFormat) {
  const kx = after.width / before.width;
  const ky = after.height / before.height;
  return {
    ...depthFactors(before, after),
    [KEY_PATHS.x]: kx,
    [KEY_PATHS.y]: ky,
    [KEY_PATHS.scale]: fit === "none" ? Math.min(kx, ky) : 1,
  };
}

// shortcut: an off-center pivot drifts when the aspect changes (placing it needs the picture size), upgrade when resize gets picture sizes
/**
 * Keeps a picture in the same proportion of the frame when the frame changes size. A `contain`
 * picture keeps its scale, because it already refits to the new frame; a picture at its natural
 * size scales by the smaller ratio.
 */
export function scaleTransform(
  transform: ClipTransform,
  fit: ClipFit,
  before: ProjectFormat,
  after: ProjectFormat,
): ClipTransform {
  const factors = pictureFactors(fit, before, after);
  return {
    ...transform,
    x: transform.x * factors[KEY_PATHS.x],
    y: transform.y * factors[KEY_PATHS.y],
    scale: transform.scale * factors[KEY_PATHS.scale],
  };
}

/** A card's place in space after a resize: farther or closer with the frame; its angles stay. */
export function scaleSpace(
  space: ClipSpace,
  before: ProjectFormat,
  after: ProjectFormat,
): ClipSpace {
  return { ...space, depth: space.depth * depthFactors(before, after)[KEY_PATHS.depth] };
}

/**
 * The key tracks with the values of each path in `factors` multiplied by its factor; undefined when
 * the clip has none of them.
 */
export function scaleKeys(
  animation: Record<string, KeyTrack> | undefined,
  factors: Record<string, number>,
): Record<string, KeyTrack> | undefined {
  if (!animation) return undefined;
  const scaled: Record<string, KeyTrack> = {};
  for (const [path, factor] of Object.entries(factors)) {
    const track = animation[path];
    if (track) scaled[path] = scaleTrack(track, factor);
  }
  return Object.keys(scaled).length > 0 ? { ...animation, ...scaled } : undefined;
}
