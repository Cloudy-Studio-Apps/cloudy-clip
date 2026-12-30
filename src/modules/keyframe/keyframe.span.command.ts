import { z } from "zod";
import { CommandFailure, defineCommand } from "@/core";
import {
  animationRef,
  checkKeyValue,
  emptyTrack,
  requireField,
  requireOwner,
  trackAt,
} from "@/modules/animation";
import { projectRef, writeSpan, type Keyframe } from "@/modules/project";
import { OWNER_HELP, keyValue, ownerId, time } from "./keyframe.guards";

/** Replaces an owner's keys inside spans of time with straight points, leaving the rest as it plays. */
export const writeKeySpan = defineCommand({
  id: "keyframe.writeSpan",
  label: "Write keyframes",
  description: `Replaces the keys of a field ("path", e.g. "sound.volumeDb") of an owner (${OWNER_HELP}) inside one or more "spans", in one step: a drawn stroke, or a pass that wrote in several places. Each span goes from "from" to "to" (timeline microseconds, both included, from the owner's start to its very end; a volume line runs from 0 with no end) and holds "points" ({at, value}, each inside that span). The value runs straight from each point to the next, and the field outside the spans plays as before: a key 1 microsecond (of a clip's content) before "from" and one after "to" holds the value it had there (its static value when it had no keys), none where a key already sits, so the change is a step at the span's edges. Not so on a track that repeats (it loops before its first key or after its last): the laps are made of the keys, so writing among or past them changes every lap, outside the spans too. A span with no points is cleared. Spans apply in order, so where two meet the later one wins. A clip's keys sit on its content, so they follow its speed and splits. Fails with animation.owner_not_found, animation.not_keyable, animation.invalid_value and keyframe.invalid_span (a point outside its span, a span outside the owner or from after to), changing nothing. Returns { keyIds, edgeKeyIds }: the ids of the keys now inside the spans, and of the ones this write added just outside them to hold the old value, so keyframe_remove can take out everything it wrote.`,
  undoable: true,
  input: z.object({
    ownerId,
    path: z.string(),
    spans: z
      .array(
        z.object({
          from: time,
          to: time,
          points: z.array(z.object({ at: time, value: keyValue })),
        }),
      )
      .min(1),
  }),
  async run(ctx, { path, spans, ...input }) {
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const owner = requireOwner(animation, state, input.ownerId);
    const field = requireField(animation, owner, path);
    const { start } = owner;
    // A stroke may reach the owner's very end, one past the last time a key may take.
    const end = owner.end + 1;
    const old = trackAt(owner, path) ?? emptyTrack(field);
    let track = old;
    const written: { low: number; high: number }[] = [];
    for (const { from, to, points } of spans) {
      if (
        from > to ||
        from < start ||
        to > end ||
        points.some((point) => point.at < from || point.at > to)
      ) {
        throw new CommandFailure(
          "keyframe.invalid_span",
          `Every point must sit between from (${from}) and to (${to}), inside "${owner.id}" (${start} to ${end}), and from must not be after to.`,
          { ownerId: owner.id, path, from, to },
        );
      }
      const [low, high] = [owner.toKeyTime(from), owner.toKeyTime(to)];
      written.push({ low, high });
      track = writeSpan(
        track,
        low,
        high,
        points.map((point) => ({
          t: owner.toKeyTime(point.at),
          value: checkKeyValue(field, point.value, { ownerId: owner.id }),
        })),
        // Only used without keys, when every time has the static value.
        owner.read(field, from),
      );
    }
    // Stored as drawn.
    await animation.write(ctx, [{ ownerId: owner.id, tracks: { [path]: track } }], false);

    const had = new Set(old.keys.map(({ id }) => id));
    const inside = ({ t }: Keyframe) => written.some(({ low, high }) => t >= low && t <= high);
    return {
      keyIds: track.keys.filter(inside).map(({ id }) => id),
      edgeKeyIds: track.keys.filter((key) => !inside(key) && !had.has(key.id)).map(({ id }) => id),
    };
  },
});
