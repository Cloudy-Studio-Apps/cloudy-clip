import { z } from "zod";
import { CommandFailure, createId, defineCommand } from "@/core";
import { keyInto, POINT_COORDS, pointPath } from "@/modules/mask";
import {
  clipPlacement,
  formatOf,
  IDENTITY_TRANSFORM,
  projectRef,
  sourceSpan,
  type KeyTrack,
  type PathPoint,
} from "@/modules/project";
import { requireAuto, requireTarget } from "./automask.guards";
import { automaskRef } from "./automask.ref";
import { pathFrames } from "./logic/outline";
import { thinKeys } from "./logic/thin";
import { contentOfSource } from "./logic/time";

/** Turns a tracked auto mask into a path mask whose points follow the object, keyed over time. */
export const toPath = defineCommand({
  id: "automask.toPath",
  label: "Convert auto mask to path",
  description:
    'Replaces a tracked auto mask with a path mask of "points" (8 to 64, default 24) that follows the object\'s outline, made from the final matte (after refine). A still becomes a path with no keys. Only the largest piece of the object is kept; holes and smaller pieces are dropped. A frame is keyed only where the shape moved more than "smoothness" output px (0.5 to 4, default 1.5) from what its neighbors\' keys give. The mask keeps its id, mode, invert, opacity, feather and expansion, and its name says "Path" for "Auto". One undo step brings the auto mask back. Fails with automask.clip_not_found, automask.not_found, automask.not_media, automask.not_tracked (not tracked, or changed or still working since) and automask.invalid (no object in the matte). Returns { maskId }.',
  undoable: true,
  input: z.object({
    clipId: z.string(),
    maskId: z.string(),
    points: z.number().int().min(8).max(64).default(24),
    smoothness: z.number().min(0.5).max(4).default(1.5),
  }),
  async run(ctx, { clipId, maskId, points, smoothness }) {
    const { store } = ctx.require(projectRef);
    const api = ctx.require(automaskRef);
    const target = requireTarget(ctx, store.getState(), clipId);
    requireAuto(target.clip, maskId);
    // A changed or busy mask's last matte no longer matches its clicks and options.
    const job = api.status.getState().masks[`${clipId}/${maskId}`];
    const matte = job?.state === "ready" ? job.lastMatte : undefined;
    if (!matte) {
      throw new CommandFailure(
        "automask.not_tracked",
        "Track the mask and let it finish before converting it.",
      );
    }
    const outlines = await api.service.outlines(target.media.id, matte.name, matte.from, matte.to);
    api.service.forgetOutlines();
    // The document may have moved on while the native side worked.
    const state = store.getState();
    const { clip } = requireTarget(ctx, state, clipId);
    const mask = requireAuto(clip, maskId);
    const fitted = clipPlacement(formatOf(state, clip), target.picture, IDENTITY_TRANSFORM);
    const lo = clip.sourceIn;
    const hi = lo + sourceSpan(clip);
    // A still's one picture becomes the path with no keys.
    const frames = thinKeys(
      pathFrames(
        target.still ? outlines.slice(0, 1) : outlines.filter((o) => o.atUs >= lo && o.atUs <= hi),
        points,
        fitted,
        (source) => contentOfSource(clip, source),
      ),
      smoothness,
    );
    if (frames.length === 0) {
      throw new CommandFailure("automask.invalid", "The matte has no object to follow.");
    }
    const first = frames[0]!.points;
    const ids = first.map(() => createId("point"));
    const animation: Record<string, KeyTrack> = { ...clip.animation };
    for (const frame of target.still ? [] : frames) {
      ids.forEach((pid, j) => {
        for (const c of POINT_COORDS) {
          keyInto(animation, pointPath(maskId, pid, c), frame.at, frame.points[j]![c], 0);
        }
      });
    }
    const stored: Record<string, PathPoint> = Object.fromEntries(
      ids.map((id, j) => [id, first[j]!]),
    );
    ctx.mutate(store, (draft) => {
      const clipDraft = draft.clips[clipId]!;
      clipDraft.masks![maskId] = {
        ...mask,
        name: mask.name.replace(/\bAuto\b/, "Path"),
        shape: { kind: "path", scale: 1, points: stored, pointOrder: ids },
      };
      if (!target.still) clipDraft.animation = animation;
    });
    return { maskId };
  },
});
