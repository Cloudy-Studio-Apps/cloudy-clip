// Smooth keys after an edit: their two sides brought back to one speed, or `smooth` gone where they can't be.
import { deepEqual } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import {
  bends,
  easeOfHandles,
  projectConfig,
  type Keyframe,
  type KeyEase,
  type KeyTrack,
} from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { SideHandle } from "../keyframe.graph.types";
import type { KeySide, SettleOptions } from "../keyframe.types";
import { turned, withOwnSide } from "./shaping";
import {
  changeOf,
  inLine,
  leftOf,
  meetingSpeed,
  otherSide,
  reachOf,
  sideHandle,
  SIDES,
} from "./slopes";

const { leastReach, sameLength } = keyframeConfig.graph;
const NONE: ReadonlySet<string> = new Set();

/** The bezier that moves as a straight line does, with both handles out. */
const evenEase = (): KeyEase => easeOfHandles(projectConfig.ease.evenHandles, 1);

/**
 * Turns this side of the key at `i` to a speed, writing on `keys`, with its handle no higher than `highest`. A
 * smooth key at the other end keeps its own speed.
 */
function turnSide(
  owner: KeyOwner,
  track: KeyTrack,
  keys: Keyframe[],
  i: number,
  side: KeySide,
  speed: number,
  highest: number,
): void {
  const now = { ...track, keys };
  const left = leftOf(i, side);
  const write = (ease: KeyEase) => (keys[left] = { ...keys[left]!, ease });
  const far = side === "out" ? i + 1 : i - 1;
  if (!bends(keys[left]!)) write(evenEase());
  else if (keys[far]!.smooth) {
    // A handle that is off points at this one, so it would turn too.
    const end = sideHandle(owner, now, far, otherSide(side))!;
    if (end.handles && reachOf(end.handles, end.side) < leastReach) write(withOwnSide(end));
  }
  write(turned(sideHandle(owner, now, i, side)!, speed, highest));
}

/** How high a side's handle ends over its key, up or down; one that is off counts as an even move's. */
const heightOf = ({ handles, side, reach, change }: SideHandle) =>
  Math.abs(
    handles && reach >= leastReach
      ? handles[side].v
      : change * projectConfig.ease.evenHandles[side].v,
  );

/**
 * How many times too high even the shortest handle on the other side ends at the speed of the side that is
 * kept, 1 when it doesn't: it has room for what either segment moves (a jump in a µs, then seconds, has not).
 */
function excess(own: SideHandle, other: SideHandle, highest: number): number {
  if (own.speed === 0) return 1;
  const room = Math.max(Math.abs(own.change), heightOf(own), highest);
  return Math.max(1, (leastReach * Math.abs(own.speed) * other.seconds) / room);
}

/**
 * Brings the two sides of the key at `i` to one speed, writing on `keys`: that of the side `kept`, which stays
 * as it is, or else the one where both meet (`meetingSpeed`). A turned handle ends no higher than its segment
 * moves its way, or than it was before the edit (`was`): on a longer or flatter segment, one as long as it was would throw
 * the value past the keys. Where it can't be short enough (`excess`) no side is kept, and both slow down, the
 * more the higher it would end. False when a side can't have handles.
 */
function align(
  owner: KeyOwner,
  track: KeyTrack,
  keys: Keyframe[],
  i: number,
  was: (side: KeySide) => SideHandle | undefined,
  kept?: KeySide,
): boolean {
  const [before, after] = SIDES.map((side) => sideHandle(owner, track, i, side));
  if (!before?.handles || !after?.handles) return false;
  const sides = { in: before, out: after };
  const wanted = kept ? sides[kept].speed : meetingSpeed(before.speed, after.speed);
  // Its segment's move counts only the way the handle goes. Lower than what is saved, it would come out level.
  const highest = (side: KeySide) =>
    Math.max(
      Math.sign(wanted) * sides[side].change,
      // A new side has no height from before: that of the side it goes on from, or of the curve it came with.
      heightOf(was(side) ?? sides[kept ?? side]),
      10 ** -projectConfig.ease.decimals,
    );
  const other = kept && otherSide(kept);
  const over = other ? excess(sides[kept], sides[other], highest(other)) : 1;
  // Squared: with the shortest handle its height is then as many times lower as it was too high.
  const speed = wanted / over ** 2;
  for (const side of SIDES) {
    if (side === kept && over === 1) continue;
    turnSide(owner, track, keys, i, side, speed, highest(side) / over);
  }
  return true;
}

/**
 * What turning Smooth on does to the keys with these ids: linear segments beside them become the bezier
 * that moves the same, so each side has a handle, and sides out of line meet at one speed. A key beside a
 * curve `given` with it stays as it is.
 */
export function alignKeys(
  owner: KeyOwner,
  track: KeyTrack,
  ids: ReadonlySet<string>,
  given: ReadonlySet<string>,
): KeyTrack {
  if (track.blend === "step") return track;
  const isGiven = (i: number) => given.has(track.keys[i]?.id ?? "");
  const places = track.keys.flatMap(({ id }, i) =>
    ids.has(id) && !SIDES.some((side) => isGiven(leftOf(i, side))) ? [i] : [],
  );
  if (places.length === 0) return track;
  const beside = new Set(places.flatMap((i) => SIDES.map((side) => leftOf(i, side))));
  const even = track.keys.map((key, i) =>
    beside.has(i) && track.keys[i + 1] && !bends(key) ? { ...key, ease: evenEase() } : key,
  );
  const from = { ...track, keys: even };
  const keys = [...even];
  for (const i of places) {
    if (!inLine(owner, from, i))
      align(owner, from, keys, i, (side) => sideHandle(owner, from, i, side));
  }
  return { ...track, keys };
}

/** Whether a side of a key has the segment it had: as long, with the same change and curve. */
function sameSide(track: KeyTrack, was: number, next: KeyTrack, i: number, side: KeySide): boolean {
  const [a, b] = [leftOf(was, side), leftOf(i, side)];
  const [from, to, start, end] = [track.keys[a], track.keys[a + 1], next.keys[b], next.keys[b + 1]];
  if (!from || !to || !start || !end) return false;
  const change = changeOf(track, a);
  return (
    Math.abs(to.t - from.t - (end.t - start.t)) <= sameLength &&
    // Moving both keys alike leaves only rounding.
    Math.abs(changeOf(next, b) - change) <= projectConfig.ease.zeroChange * Math.abs(change) &&
    deepEqual(from.ease, start.ease)
  );
}

/**
 * `next`, what an edit makes of `track` (other times, values, curves or keys), with its smooth keys still in
 * line. One the edit takes out of line has its handles turned (`align`): the side whose segment
 * changed to the speed of the one that didn't, or both to the one where they meet. A curve `given` by the
 * edit is never turned: a key beside one that is now out of line, or beside a curve without
 * handles, loses its `smooth`. The first and last key have one side and keep it, as the keys `named` do.
 */
export function settleSmooth(
  owner: KeyOwner,
  track: KeyTrack,
  next: KeyTrack,
  { named = NONE, given = NONE }: SettleOptions = {},
): KeyTrack {
  if (next.blend === "step" || !next.keys.some(({ smooth }) => smooth)) return next;
  const places = new Map(track.keys.map(({ id }, i) => [id, i]));
  const keys = [...next.keys];
  next.keys.forEach((key, i) => {
    const inside = i > 0 && i < next.keys.length - 1;
    if (!key.smooth || !inside || named.has(key.id) || inLine(owner, next, i)) return;
    // A new key was nowhere: it has no side there, so both count as changed.
    const was = places.get(key.id) ?? -1;
    const before = (side: KeySide) => sideHandle(owner, track, was, side);
    const same = SIDES.filter((side) => sameSide(track, was, next, i, side));
    const wasInLine = was <= 0 || was === track.keys.length - 1 || inLine(owner, track, was);
    const free = SIDES.every((side) => !given.has(next.keys[leftOf(i, side)]!.id));
    if (same.length === 2) return;
    const kept = same.length === 1 ? same[0] : undefined;
    if (free && wasInLine && align(owner, next, keys, i, before, kept)) return;
    // Out of line before too, and moving as it did.
    const moves = (side: KeySide) =>
      before(side)?.speed === sideHandle(owner, next, i, side)?.speed;
    if (SIDES.every(moves)) return;
    const corner = { ...keys[i]! };
    delete corner.smooth;
    keys[i] = corner;
  });
  return keys.every((key, i) => key === next.keys[i]) ? next : { ...next, keys };
}
