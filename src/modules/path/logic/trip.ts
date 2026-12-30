import { deepEqual } from "@/core";
import {
  glideParts,
  KEY_PATHS,
  projectConfig,
  type Clip,
  type EasePart,
  type KeyEase,
  type KeyTrack,
} from "@/modules/project";
import { pathConfig } from "../path.config";
import type { ArriveId, ArriveKind, LeaveId, LeaveKind, Trip } from "../path.types";

const { softShare } = projectConfig.path;
const { first, overshoot, bounce } = pathConfig.trip;

/** The ways a trip starts, in the order they are offered. */
export const LEAVES: readonly LeaveKind[] = [
  { id: "now", label: "At once", up: 0 },
  { id: "soft", label: "Soft", up: softShare },
];

/** On past the end at the same speed, then back to it. */
function pastAndBack(slope: number): EasePart[] {
  const { lands, reach, peak } = overshoot;
  const turn = lands + (1 - lands) * peak;
  const top = 1 + reach;
  const out = (turn - lands) / 3;
  const back = (1 - turn) / 3;
  return [
    {
      x1: lands + out,
      y1: 1 + Math.min(reach, slope * out),
      x2: turn - out,
      y2: top,
      x: turn,
      y: top,
    },
    { x1: turn + back, y1: top, x2: 1 - back, y2: 1, x: 1, y: 1 },
  ];
}

/** Back from the end and to it again, one parabola a hop. Only the last lap bounces, so its share is a lap's. */
function hopping(_slope: number, laps: number): EasePart[] {
  const { lands, hops } = bounce;
  let from: number = lands;
  return hops.map(({ width, height }, i) => {
    // Adding up the shares may miss the end by a rounding, and a curve has to end on it.
    const to = i === hops.length - 1 ? 1 : from + width * (1 - lands);
    const third = (to - from) / 3;
    const low = 1 - (4 * height) / 3 / laps;
    const hop = { x1: from + third, y1: low, x2: to - third, y2: low, x: to, y: 1 };
    from = to;
    return hop;
  });
}

/** The ways a trip ends, in the order they are offered. */
export const ARRIVES: readonly ArriveKind[] = [
  { id: "stop", label: "Stop", down: 0, lands: 1 },
  { id: "soft", label: "Soft", down: softShare, lands: 1 },
  { id: "overshoot", label: "Overshoot", down: 0, lands: overshoot.lands, after: pastAndBack },
  { id: "bounce", label: "Bounce", down: 0, lands: bounce.lands, after: hopping },
];

/** The curve of a whole trip that leaves and arrives so. */
export function tripEase(leave: LeaveId, arrive: ArriveId, laps: number): KeyEase {
  const { up } = LEAVES.find(({ id }) => id === leave)!;
  const { down, lands, after } = ARRIVES.find(({ id }) => id === arrive)!;
  if (!up && !down && !after) return { kind: "linear" };
  const parts = glideParts(up, down).map((part) => ({
    ...part,
    x1: part.x1 * lands,
    x2: part.x2 * lands,
    x: part.x * lands,
  }));
  if (!after) return { kind: "curve", parts };
  const landing = parts.at(-1)!;
  const slope = (landing.y - landing.y2) / (landing.x - landing.x2);
  // Up to the end a trip covers its laps; past it, Progress is path lengths (`placeOf`).
  return { kind: "curve", parts: [...parts, ...after(slope * laps, laps)] };
}

/** The choices a trip was made with, read from its first and last stretch. */
export function tripOf({ keys }: KeyTrack, laps: number): Trip {
  const start = keys[0]?.ease ?? { kind: "linear" };
  const end = keys.at(-2)?.ease ?? { kind: "linear" };
  if (keys.length > 2) {
    const leave = LEAVES.find(({ id }) => deepEqual(start, tripEase(id, "stop", laps)));
    const arrive = ARRIVES.find(({ id }) => deepEqual(end, tripEase("now", id, laps)));
    return { leave: leave?.id ?? null, arrive: arrive?.id ?? null };
  }
  if (keys.length === 2) {
    for (const { id: leave } of LEAVES) {
      const arrive = ARRIVES.find(({ id }) => deepEqual(start, tripEase(leave, id, laps)));
      if (arrive) return { leave, arrive: arrive.id };
    }
  }
  return { leave: null, arrive: null };
}

/** The choices of a clip's trip; none for a clip without one. */
export function choicesOf(clip: Clip): Trip {
  const track = clip.animation?.[KEY_PATHS.progress];
  return track && clip.follow ? tripOf(track, clip.follow.laps) : { leave: null, arrive: null };
}

/**
 * The trip with these choices; a null side is left as it is. With only two keys one curve holds both
 * sides, so where one is given a null other becomes the usual one (`trip.first`).
 * A mark beside a choice stops being smooth.
 */
export function withTrip(track: KeyTrack, { leave, arrive }: Trip, laps: number): KeyTrack {
  const last = track.keys.length - 1;
  if (last < 1) return track;
  const eases = new Map<number, KeyEase>();
  if (last === 1) {
    if (leave || arrive) {
      eases.set(0, tripEase(leave ?? first.leave, arrive ?? first.arrive, laps));
    }
  } else {
    if (leave) eases.set(0, tripEase(leave, "stop", laps));
    if (arrive) eases.set(last - 1, tripEase("now", arrive, laps));
  }
  const keys = track.keys.map((key, i) => ({
    ...key,
    ...(eases.has(i) && { ease: eases.get(i) }),
  }));
  // A smooth mark would turn the choice's curve to keep its line, and it would read back as made by hand.
  if (last > 1 && leave) delete keys[1]!.smooth;
  if (last > 1 && arrive) delete keys[last - 1]!.smooth;
  return { ...track, keys };
}
