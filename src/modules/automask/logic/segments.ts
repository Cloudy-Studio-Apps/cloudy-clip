import type { ClipId, MaskId, MediaId, ProjectState } from "@/modules/project";
import type { AutoShape, Segment, Want } from "../automask.types";
import { stableHash } from "./hash";

/** Bump when tracking or refining changes, so every old result is made again. */
export const AUTOMASK_RECIPE = 1;

function piece(
  shape: AutoShape,
  file: string,
  from: number,
  to: number,
  start: Segment["start"],
  end: Segment["end"],
): Segment {
  const quality = shape.quality;
  const name = `seg-${stableHash({ file, from, to, start, end, quality, recipe: AUTOMASK_RECIPE })}`;
  return { name, from, to, start, end };
}

/**
 * Cuts the range at every clicked frame inside it. A prompt outside the range doesn't cut; no
 * range (null) means no segments.
 */
export function segmentsOf(shape: AutoShape, file: string): Segment[] {
  const range = shape.range;
  if (!range) return [];
  const inside = shape.prompts.filter((p) => p.at >= range.from && p.at <= range.to);
  const first = inside[0];
  const last = inside[inside.length - 1];
  if (!first || !last) return [piece(shape, file, range.from, range.to, null, null)];
  const out = [piece(shape, file, range.from, first.at, null, first)];
  for (let i = 0; i + 1 < inside.length; i++) {
    const a = inside[i]!;
    const b = inside[i + 1]!;
    out.push(piece(shape, file, a.at, b.at, a, b));
  }
  out.push(piece(shape, file, last.at, range.to, last, null));
  return out.filter((s) => s.to > s.from);
}

/** The matte's cache name: its segments, the refine values and the range. */
export function matteName(shape: AutoShape, file: string): string {
  const segments = segmentsOf(shape, file).map((s) => s.name);
  return `matte-${stableHash({ segments, refine: shape.refine, range: shape.range })}`;
}

/** A still's cache name: its first prompt, quality and refine values. */
export function stillName(shape: AutoShape, file: string): string {
  const { quality, refine } = shape;
  const prompt = shape.prompts[0];
  return `still-${stableHash({ file, prompt, quality, refine, recipe: AUTOMASK_RECIPE })}`;
}

/**
 * Everything the project's auto masks need made: one per auto mask with a range, or per mask on a
 * still image with a prompt. Skips the mask being picked and files without a known revision.
 */
export function wanted(
  project: ProjectState,
  revisionOf: (id: MediaId) => number | undefined,
  picking: { clipId: ClipId; maskId: MaskId | null } | null,
): Want[] {
  const out: Want[] = [];
  for (const clip of Object.values(project.clips)) {
    const mediaId = clip.mediaId;
    const media = mediaId ? project.media[mediaId] : undefined;
    if (!mediaId || !media || !clip.masks) continue;
    const revision = revisionOf(mediaId);
    if (revision === undefined) continue;
    const file = `${mediaId}@${revision}`;
    const still = media.kind === "image";
    for (const mask of Object.values(clip.masks)) {
      const shape = mask.shape;
      if (shape.kind !== "auto") continue;
      if (picking && picking.clipId === clip.id && picking.maskId === mask.id) continue;
      const base = { clipId: clip.id, maskId: mask.id, mediaId, still };
      if (still) {
        if (shape.prompts.length === 0) continue;
        out.push({ ...base, segments: [], matte: stillName(shape, file) });
      } else if (shape.range) {
        out.push({ ...base, segments: segmentsOf(shape, file), matte: matteName(shape, file) });
      }
    }
  }
  return out;
}
