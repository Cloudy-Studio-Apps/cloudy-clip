import { z } from "zod";
import { CommandFailure, createId, deepEqual, defineCommand, type Micros } from "@/core";
import { animationRef, reachAt, requireOwner } from "@/modules/animation";
import {
  isUnder,
  projectRef,
  withoutTracks,
  type PathPoint,
  type PointId,
  keyTimeAt,
  setAnimation,
} from "@/modules/project";
import { requireMask, requirePictureClip } from "./mask.guards";
import { MAX_POINTS, maskPoint } from "./mask.schema";
import {
  POINT_COORDS,
  pointPath,
  pointsAt,
  shapeAt,
  shapeKeyTimes,
  shapeMoments,
  shapePath,
  shapeTrack,
} from "./logic/keys";
import { dropFlat, outlinePoints } from "./logic/outline";
import { withInsertedPoint, withPointKeys, withPointsOf } from "./logic/point.edits";
import type { PointChange } from "./mask.types";

const invalid = (message: string) => new CommandFailure("mask.invalid", message);

/** Replaces a path mask's points; on an animated path, what changed is keyed at `at`. */
export const setPoints = defineCommand({
  id: "mask.setPoints",
  label: "Edit mask points",
  description: `Sets the points of a path mask, in order (3 to ${MAX_POINTS} { id?, x, y, inX, inY, outX, outY }, relative to the mask's x/y as mask_list gives them, handles as offsets). Listed ids keep their point, a point without an id is new, unlisted points go with their keys. The keys of a path are whole shapes, on masks.<maskId>.shape.points (a point may also have keys of its own, on masks.<maskId>.shape.points.<pointId>.x and the like, which win over the shape). When the path has keys, "at" (timeline microseconds) writes what changed there: on a coordinate's own keys where it has them, the rest as one key of the whole shape (eased when it is the shape's first; keyframe_set_ease changes that); without it a changed keyed coordinate fails with mask.animated. "insertAt" { after, t } marks the one new point as inserted on the segment after point "after" at t (0-1): on an animated path it goes into every keyed shape, on that shape's own curve, and its neighbors' handles are cut to match, so no keyed shape changes, and nothing between the keys either unless a neighbor has keys of its own with other times, curves or repeats. Past the ends of a track that repeats, the key goes to the moment of its lap that shows at "at" (a point's own track with "offset" gets it at "at" itself, which lengthens its laps). A key of the whole shape inside a Bounce, Elastic, spring or steps curve changes how every point moves around it, since those curves can't be cut. A new point without insertAt sits still where you put it. Fails with mask.clip_not_found, mask.not_found, mask.invalid and mask.animated. Returns { pointIds }.`,
  undoable: true,
  input: z.object({
    clipId: z.string(),
    maskId: z.string(),
    points: z
      .array(maskPoint.extend({ id: z.string().optional() }))
      .min(3)
      .max(MAX_POINTS),
    insertAt: z.object({ after: z.string(), t: z.number().min(0).max(1) }).optional(),
    at: z.number().int().min(0).optional(),
  }),
  run(ctx, { clipId, maskId, points, insertAt, at }) {
    const { store } = ctx.require(projectRef);
    const state = store.getState();
    const clip = requirePictureClip(ctx, state, clipId);
    const shape = requireMask(clip, maskId).shape;
    if (shape.kind !== "path") throw invalid(`Mask "${maskId}" is not a path.`);
    const listed = points.flatMap((p) => (p.id === undefined ? [] : [p.id]));
    if (
      new Set(listed).size !== listed.length ||
      listed.some((id) => !Object.hasOwn(shape.points, id))
    ) {
      throw invalid("Each id must be a point of the mask, listed once.");
    }
    const order: PointId[] = points.map((p) => p.id ?? createId("point"));
    const next: Record<PointId, PathPoint> = Object.fromEntries(
      points.map(({ x, y, inX = 0, inY = 0, outX = 0, outY = 0 }, i) => [
        order[i]!,
        { x, y, inX, inY, outX, outY },
      ]),
    );
    const path = shapePath(maskId);
    const whole = clip.animation?.[path] !== undefined;
    const animated = Object.keys(clip.animation ?? {}).some((p) => isUnder(p, path));
    const t = at === undefined ? undefined : keyTimeAt(clip, at);
    let animation = { ...clip.animation };
    /** The new point and the handles facing it, which the insert places in every shape. */
    const placed = new Set<string>();

    if (insertAt) {
      const fresh = order.filter((_, i) => points[i]!.id === undefined);
      const after = order.indexOf(insertAt.after);
      if (fresh.length !== 1 || after < 0 || order[(after + 1) % order.length] !== fresh[0]) {
        throw invalid('"insertAt" needs exactly one new point, listed right after "after".');
      }
      const added = fresh[0]!;
      const kept = order.filter((id) => id !== added);
      const i = kept.indexOf(insertAt.after);
      const nextId = kept[(i + 1) % kept.length]!;
      const place = { i, u: insertAt.t, added };
      animation = withInsertedPoint(animation, maskId, shape.points, next, kept, place);
      for (const c of ["outX", "outY"]) placed.add(pointPath(maskId, insertAt.after, c));
      for (const c of ["inX", "inY"]) placed.add(pointPath(maskId, nextId, c));
    }
    animation = withPointsOf(animation, maskId, next);

    const now = t === undefined ? shape.points : pointsAt(clip.animation, maskId, shape.points, t);
    const changes = Object.keys(now).flatMap((pid): PointChange[] =>
      POINT_COORDS.flatMap((coord) => {
        const value = next[pid]?.[coord];
        if (value === undefined || value === now[pid]![coord]) return [];
        return placed.has(pointPath(maskId, pid, coord)) ? [] : [{ pid, coord, value }];
      }),
    );
    if (changes.length === 0 && deepEqual(order, shape.pointOrder)) return { pointIds: order };
    if (t !== undefined && animated) {
      const owner = requireOwner(ctx.require(animationRef), state, clipId);
      const reach = (time: Micros) => reachAt(owner, time);
      animation = withPointKeys(animation, maskId, next, changes, t, reach);
    }
    const keyed = changes
      .map(({ pid, coord }) => pointPath(maskId, pid, coord))
      .find((p) => whole || clip.animation?.[p]);
    if (t === undefined && keyed) {
      throw new CommandFailure(
        "mask.animated",
        `"${keyed}" is animated: pass "at" (a timeline time) to key it.`,
      );
    }

    ctx.mutate(store, (draft) => {
      const target = draft.clips[clipId]!;
      target.masks![maskId]!.shape = { ...shape, points: next, pointOrder: order };
      setAnimation(target, animation);
    });
    return { pointIds: order };
  },
});

/** Turns a preset mask into a path of points with the same outline, its keys as one track of shapes. */
export const convertMask = defineCommand({
  id: "mask.convert",
  label: "Convert mask to points",
  description:
    "Turns a rectangle, ellipse, star or heart mask into a path with the same outline (points relative to the mask's x/y, scale 1; position and rotation stay on the mask). If its shape numbers had keys, the path gets one track of whole shapes, on masks.<maskId>.shape.points, with a key at each of their times (the outline then), and their keys go. When those numbers share their times, curves and repeats, so does the new track, and an ellipse or heart moves as before; otherwise the track is linear between keys and holds past them. A rounded rectangle, or a star whose inner is keyed, is exact at the keys only. Fails with mask.clip_not_found, mask.not_found and mask.invalid (linear, mirror, already a path, or a star whose point count changes over time). Returns { pointIds }.",
  undoable: true,
  input: z.object({ clipId: z.string(), maskId: z.string() }),
  run(ctx, { clipId, maskId }) {
    const { store } = ctx.require(projectRef);
    const clip = requirePictureClip(ctx, store.getState(), clipId);
    const mask = requireMask(clip, maskId);
    if (mask.shape.kind === "path") throw invalid(`Mask "${maskId}" is already a path.`);
    if (mask.shape.kind === "auto") throw invalid("An auto mask can't become points.");
    const prefix = `masks.${maskId}.shape.`;
    const paths = Object.keys(clip.animation ?? {}).filter((path) => path.startsWith(prefix));
    const times = shapeKeyTimes(clip.animation, maskId);
    const { moments, repeats } = shapeMoments(clip.animation ?? {}, paths, times);
    const shapes = moments.map(({ tracks, t }) => shapeAt(tracks, mask, t));
    const outlines = [mask.shape, ...shapes].map((s) => outlinePoints(mask, s));
    const first = outlines[0];
    if (!first) throw invalid(`A ${mask.shape.kind} mask can't become points.`);
    if (outlines.some((o) => o?.length !== first.length)) {
      throw invalid("The star's number of points changes over time.");
    }
    const [still, ...keyed] = dropFlat(outlines as PathPoint[][]);
    const ids = still!.map(() => createId("point"));
    const animation = withoutTracks(clip.animation, (path) => path.startsWith(prefix)) ?? {};
    const byId = (points: PathPoint[]) => Object.fromEntries(ids.map((id, j) => [id, points[j]!]));
    if (moments.length > 0) {
      const frames = moments.map(({ t, ease }, k) => ({ t, ease, points: byId(keyed[k]!) }));
      animation[shapePath(maskId)] = { ...shapeTrack(frames), ...repeats };
    }
    ctx.mutate(store, (draft) => {
      const target = draft.clips[clipId]!;
      target.masks![maskId]!.shape = {
        kind: "path",
        scale: 1,
        points: byId(still!),
        pointOrder: ids,
      };
      setAnimation(target, animation);
    });
    return { pointIds: ids };
  },
});
