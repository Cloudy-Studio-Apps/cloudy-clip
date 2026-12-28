import { z } from "zod";
import { CommandFailure, defineCommand } from "@/core";
import { animationRef, requireOwner, toleranceAt } from "@/modules/animation";
import { keyTimeAt, projectRef, setAnimation } from "@/modules/project";
import { keyInto, POINT_COORDS, pointPath, pointsAt, shapeTrackOf } from "./logic/keys";
import { withOwnPoint } from "./logic/point.edits";
import { requireMask, requirePictureClip } from "./mask.guards";

const invalid = (message: string) => new CommandFailure("mask.invalid", message);

/** Gives one point of a path mask tracks of its own, without changing what is drawn. */
export const animatePoint = defineCommand({
  id: "mask.animatePoint",
  label: "Animate point on its own",
  description:
    'Gives one point of a path mask keys of its own, on masks.<maskId>.shape.points.<pointId>.x, y, inX, inY, outX and outY, which win over the keys of the whole shape. Nothing drawn changes. When the path has shape keys, each of the six gets their times, curves and repeats ("at" is ignored). Otherwise each gets one key at "at" (timeline microseconds, brought into the clip; required then) with the value the point has there, eased (keyframe_set_ease with "linear" makes the move even). A coordinate that has keys of its own keeps them. To undo the choice later, remove the point\'s keys (keyframe_clear with these paths): it is back on the shape keys, or, without them, holds the value it had at keyframe_clear\'s "at". Fails with mask.clip_not_found, mask.not_found and mask.invalid (not a path, no such point, all six already on their own, or "at" missing). Returns { paths }, the paths newly keyed on their own.',
  undoable: true,
  input: z.object({
    clipId: z.string(),
    maskId: z.string(),
    pointId: z.string(),
    at: z.number().int().min(0).optional(),
  }),
  run(ctx, { clipId, maskId, pointId, at }) {
    const { store } = ctx.require(projectRef);
    const state = store.getState();
    const clip = requirePictureClip(ctx, state, clipId);
    const shape = requireMask(clip, maskId).shape;
    if (shape.kind !== "path") throw invalid(`Mask "${maskId}" is not a path.`);
    if (!Object.hasOwn(shape.points, pointId)) {
      throw invalid(`Mask "${maskId}" has no point "${pointId}".`);
    }
    const paths = POINT_COORDS.map((c) => pointPath(maskId, pointId, c)).filter(
      (path) => !clip.animation?.[path],
    );
    if (paths.length === 0) throw invalid(`Point "${pointId}" already has all its own keys.`);
    const stored = shape.points[pointId]!;
    const track = shapeTrackOf(clip.animation, maskId);
    let animation = { ...clip.animation };
    if (track) {
      animation = withOwnPoint(animation, maskId, pointId, stored, track);
    } else {
      if (at === undefined) {
        throw invalid('The path has no shape keys: pass "at" (a timeline time) to key the point.');
      }
      const t = keyTimeAt(clip, at);
      const tolerance = toleranceAt(requireOwner(ctx.require(animationRef), state, clipId), t);
      const point = pointsAt(clip.animation, maskId, { [pointId]: stored }, t)[pointId]!;
      for (const c of POINT_COORDS) {
        const path = pointPath(maskId, pointId, c);
        if (paths.includes(path)) keyInto(animation, path, t, point[c], tolerance);
      }
    }
    ctx.mutate(store, (draft) => setAnimation(draft.clips[clipId]!, animation));
    return { paths };
  },
});
