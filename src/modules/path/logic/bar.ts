import { clamp, MICROS_PER_SECOND, type Micros } from "@/core";
import {
  clipEnd,
  compositionClips,
  contentTime,
  KEY_PATHS,
  lapAt,
  placeOf,
  timeOfContent,
  trackValue,
  type Clip,
  type ClipId,
  type CompositionId,
  type ProjectState,
} from "@/modules/project";
import { snapSpan, snapTime } from "@/modules/timeline";
import type { Bar, BarSnap, TripGrip } from "../path.bar.types";
import type { Follower, TripSpan } from "../path.types";
import { pathConfig } from "../path.config";
import { tripSpan } from "./followers";

/**
 * What the bar under a clip shows: its whole trip, also what a cut leaves outside the clip. Null
 * without two Progress keys.
 */
export function barOf(clip: Clip): Bar | null {
  const trip = tripSpan(clip);
  const track = clip.animation?.[KEY_PATHS.progress];
  const { follow } = clip;
  if (!trip || !track || !follow || trip.arrives <= trip.leaves) return null;
  const length = trip.arrives - trip.leaves;
  const { samples, height, base, rise } = pathConfig.bar;
  const steps = samples * follow.laps;
  const progressOf = (step: number) =>
    Number(trackValue(track, contentTime(clip, Math.round(trip.leaves + (length * step) / steps))));

  const line: string[] = [];
  const laps: number[] = [];
  let before = 0;
  for (let step = 0; step <= steps; step++) {
    const progress = progressOf(step);
    line.push(`${step} ${height - base - rise * placeOf(follow, progress)}`);
    while (laps.length < lapAt(follow, progress)) {
      const starts = (laps.length + 1) / follow.laps;
      // Between two points of the drawing, taken as even.
      const passed = progress > before ? (starts - before) / (progress - before) : 1;
      laps.push(Math.max(0, step - 1 + passed) / steps);
    }
    before = progress;
  }
  return {
    ...trip,
    laps,
    marks: track.keys.slice(1, -1).map(({ id, t, value }) => ({
      id,
      at: (timeOfContent(clip, t) - trip.leaves) / length,
      place: placeOf(follow, Number(value)),
    })),
    steps,
    drawing: `M0 ${height}L${line.join("L")}L${steps} ${height}Z`,
  };
}

/** How long a trip lasts, in words: `4.9 s`, or `3 × 1.6 s` with laps. */
export function lastsText({ leaves, arrives }: TripSpan, laps: number): string {
  const seconds = (arrives - leaves) / laps / MICROS_PER_SECOND;
  const lap = `${seconds.toFixed(pathConfig.bar.decimals)} s`;
  return laps > 1 ? `${laps} × ${lap}` : lap;
}

/**
 * The trip after a drag of one end, or of the whole of it, by so much: on a snap target or else a
 * whole frame, inside the follower's room and never shorter than `bar.least` (or the room).
 */
export function dragTrip(
  { leaves, arrives, room }: Follower,
  grip: TripGrip,
  by: Micros,
  { candidates, threshold, frame }: BarSnap,
): TripSpan {
  const onTarget = (time: Micros) => candidates.includes(time);
  const onFrame = (time: Micros) => Math.round(time / frame) * frame;
  if (grip === "trip") {
    const length = Math.min(arrives - leaves, room.to - room.from);
    const near = snapSpan(leaves + by, length, candidates, threshold);
    const at = onTarget(near) || onTarget(near + length) ? near : onFrame(near);
    const from = clamp(at, room.from, room.to - length);
    return { leaves: from, arrives: from + length };
  }
  const least = Math.min(pathConfig.bar.least, room.to - room.from);
  const near = snapTime((grip === "leaves" ? leaves : arrives) + by, candidates, threshold);
  const end = onTarget(near) ? near : onFrame(near);
  if (grip === "leaves") {
    const to = Math.min(arrives, room.to);
    return { leaves: Math.max(room.from, Math.min(end, to - least)), arrives: to };
  }
  const from = Math.max(leaves, room.from);
  return { leaves: from, arrives: Math.min(room.to, Math.max(end, from + least)) };
}

/** Where the trips of a composition leave and arrive, as far as their clips show it, to snap to. */
export function tripTimes(
  state: ProjectState,
  compositionId: CompositionId,
  ignore?: ReadonlySet<ClipId>,
): Micros[] {
  return compositionClips(state, compositionId).flatMap((clip) => {
    const trip = clip.follow && !ignore?.has(clip.id) ? tripSpan(clip) : null;
    if (!trip) return [];
    return [trip.leaves, trip.arrives].filter((at) => at >= clip.start && at <= clipEnd(clip));
  });
}
