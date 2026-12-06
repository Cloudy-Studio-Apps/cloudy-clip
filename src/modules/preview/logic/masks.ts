import type { Micros } from "@/core";
import {
  orderedMasks,
  sourceTimeAt,
  type Clip,
  type ClipMask,
  type MaskId,
} from "@/modules/project";

/** A clip's enabled masks in order, with a drag's live values (`previewProps`' `masks`) over them. */
export function liveMasks(
  clip: Clip,
  live: Record<MaskId, Partial<ClipMask>> | undefined,
): ClipMask[] {
  return orderedMasks(clip).flatMap((mask) => {
    const patch = live?.[mask.id];
    const merged = patch
      ? ({ ...mask, ...patch, shape: { ...mask.shape, ...patch.shape } } as ClipMask)
      : mask;
    return merged.on === false ? [] : [merged];
  });
}

/**
 * Where a matte file covering source `from..to` is at timeline time `time`: the source time minus
 * `from`. With `reversed`, the place in its reversed copy, mirrored on the copy's own length as the
 * picture's reversed copy is (`copyLength`, once known; `to − from` until then). Null outside the
 * range.
 */
export function matteTimeAt(
  clip: Clip,
  time: Micros,
  matte: { from: Micros; to: Micros },
  reversed: boolean,
  copyLength?: Micros,
): Micros | null {
  const source = sourceTimeAt(clip, time);
  if (source < matte.from || source > matte.to) return null;
  const along = source - matte.from;
  return reversed ? (copyLength ?? matte.to - matte.from) - along : along;
}
