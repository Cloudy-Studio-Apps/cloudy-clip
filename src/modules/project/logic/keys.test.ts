import { describe, expect, it } from "vitest";
import type { KeyEase, KeyTrack } from "../project.types";
import { trackValue } from "./animate";
import { moveTrackKeys, scaleTrack, withValues, withoutKeys, writeKey, writeSpan } from "./keys";

const S = 1_000_000;
const base: KeyTrack = {
  blend: "number",
  keys: [
    { id: "a", t: 0, value: 0, ease: { kind: "hold" } },
    { id: "b", t: S, value: 1 },
  ],
};

const EASED: KeyEase = { kind: "bezier", x1: 0.42, y1: 0, x2: 0.58, y2: 1 };
const OVERSHOOT: KeyEase = { kind: "bezier", x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 };
const LEAVES: KeyEase = { kind: "value", x1: 0.3, v1: 80, x2: 0.7, v2: -40 };
const PARTS: KeyEase = {
  kind: "curve",
  parts: [
    { x1: 0.1, y1: 0, x2: 0.3, y2: 1.2, x: 0.4, y: 1.2 },
    { x1: 0.6, y1: 1.2, x2: 0.8, y2: 1, x: 1, y: 1 },
  ],
};

/** One segment from 0 to 100 over 4 s. */
const move = (ease: KeyEase): KeyTrack => ({
  blend: "number",
  keys: [
    { id: "a", t: 0, value: 0, ease },
    { id: "b", t: 4 * S, value: 100 },
  ],
});

/** Both tracks play the same at 100 times from `from` to `to`, within 0.0001 of a move of 100. */
function expectSame(now: KeyTrack, before: KeyTrack, from = 0, to = 4 * S) {
  for (let i = 0; i <= 100; i++) {
    const t = from + ((to - from) * i) / 100;
    const gap = Number(trackValue(now, t)) - Number(trackValue(before, t));
    expect(Math.abs(gap)).toBeLessThan(0.01);
  }
}

/** When `track` first reaches `value`. */
function reaches(track: KeyTrack, value: number): number {
  let t = 0;
  while (Number(trackValue(track, t)) < value) t += S / 1000;
  return t;
}

const levels = (track: KeyTrack) =>
  Array.from({ length: 401 }, (_, i) => Number(trackValue(track, (4 * S * i) / 400)));

describe("keys", () => {
  it("updates the key within tolerance and keeps its id", () => {
    const next = writeKey(base, S + 10, 5, { from: S - 90, to: S + 110 });
    expect(next.keys.map((k) => [k.id, k.t, k.value])).toEqual([
      ["a", 0, 0],
      ["b", S, 5],
    ]);
  });
  it("inserts in order with the previous key's ease", () => {
    const next = writeKey(base, S / 2, 5, { from: S / 2 - 100, to: S / 2 + 100 });
    expect(next.keys.map((k) => k.t)).toEqual([0, S / 2, S]);
    expect(next.keys[1]!.ease).toEqual({ kind: "hold" });
  });
  it("replaces a key a moved key lands on", () => {
    const next = moveTrackKeys(base, new Map([["a", S]]), (t) => ({ from: t - 100, to: t + 100 }));
    expect(next.keys.map((k) => k.id)).toEqual(["a"]);
  });
  it("drops an empty track", () => expect(withoutKeys(base, new Set(["a", "b"]))).toBeUndefined());

  it("adding a key in the middle keeps the motion", () => {
    for (const ease of [EASED, OVERSHOOT, LEAVES, PARTS]) {
      const track = move(ease);
      for (const t of [0.6 * S, 2 * S, 3.4 * S]) {
        const next = writeKey(track, t, trackValue(track, t));
        expect(next.keys.map((key) => key.t)).toEqual([0, t, 4 * S]);
        expectSame(next, track);
      }
    }
  });

  it("marks a key added on a curve smooth, and not one added on a line or with another value", () => {
    const eased = move(EASED);
    const added = (track: KeyTrack, value: number, ease?: KeyEase) =>
      writeKey(track, S, value, undefined, ease).keys[1]!;
    const there = Number(trackValue(eased, S));
    expect(added(eased, there).smooth).toBe(true);
    expect(added(eased, there + 1)).not.toHaveProperty("smooth");
    expect(added(eased, there, EASED)).not.toHaveProperty("smooth");
    expect(added(move({ kind: "linear" }), 25)).not.toHaveProperty("smooth");
  });

  it("gives the first half to the key on the left even when the new key brings its own curve", () => {
    const track = move(EASED);
    const own: KeyEase = { kind: "hold" };
    const next = writeKey(track, S, trackValue(track, S), undefined, own);
    expect(next.keys[1]!.ease).toEqual(own);
    expectSame(next, track, 0, S);
  });

  it("takes the first key's curve before it and the last key's after it", () => {
    const track = move(EASED);
    track.keys[1]!.ease = PARTS;
    const next = writeKey(writeKey(track, -S, 50), 5 * S, 50);
    expect(next.keys.map((key) => key.ease)).toEqual([EASED, EASED, PARTS, PARTS]);
  });

  it("a stroke next to an eased stretch leaves it as it was", () => {
    const track = move(EASED);
    const next = writeSpan(track, S, 2 * S, [{ t: 1.5 * S, value: -20 }], 0);
    expect(trackValue(next, 1.5 * S)).toBe(-20);
    expectSame(next, track, 0, S - 1);
    expectSame(next, track, 2 * S + 1);
  });

  it("a cleared span runs straight between its edges", () => {
    const track = move(EASED);
    const next = writeSpan(track, S, 3 * S, [], 0);
    const middle = (Number(trackValue(track, S - 1)) + Number(trackValue(track, 3 * S + 1))) / 2;
    expect(next.keys).toHaveLength(4);
    expect(next.keys[1]!.ease).toEqual({ kind: "linear" });
    expect(trackValue(next, 2 * S)).toBeCloseTo(middle, 6);
    // A key already on the edge, with a curve of its own, runs straight too.
    const bent = next.keys.map((key, i) => (i === 1 ? { ...key, ease: EASED } : key));
    expect(writeSpan({ ...next, keys: bent }, S, 3 * S, [], 0)).toEqual(next);
  });

  it("scales value curves with the values", () => {
    const track = move(LEAVES);
    const flipped = scaleTrack(track, -1);
    for (let i = 0; i <= 50; i++) {
      const t = (4 * S * i) / 50;
      expect(trackValue(flipped, t)).toBeCloseTo(-Number(trackValue(track, t)), 9);
    }
    expect(scaleTrack(flipped, -1)).toEqual(track);
  });

  it.each([
    ["a bezier", OVERSHOOT],
    ["a curve", PARTS],
  ])("another value where %s nearly reached its target keeps the size of the rest", (_, ease) => {
    const track = move(ease);
    const t = reaches(track, 101);
    const there = Number(trackValue(track, t));
    const cut = writeKey(track, t, there);
    const { id } = cut.keys[1]!;
    expect(withValues(cut, new Map([[id, there]]))).toEqual(cut);
    for (const next of [withValues(cut, new Map([[id, 50]])), writeKey(track, t, 50)]) {
      // The old curve plus a straight ramp from the new value back to it.
      for (let i = 0; i <= 50; i++) {
        const at = t + ((4 * S - t) * i) / 50;
        const ramp = (50 - there) * (1 - i / 50);
        const gap = Number(trackValue(next, at)) - Number(trackValue(track, at)) - ramp;
        expect(Math.abs(gap)).toBeLessThan(0.01);
      }
    }
  });

  it("deleting a key next to a tall curve stays within the size of the original", () => {
    const track = move({ kind: "bezier", x1: 0.36, y1: 0, x2: 0.66, y2: -0.56 });
    const t = reaches(track, 1);
    const cut = writeKey(track, t, trackValue(track, t));
    const left = withoutKeys(cut, new Set([cut.keys[1]!.id]))!;
    expect(Math.min(...levels(left))).toBeGreaterThan(Math.min(...levels(track)) - 1);
    expect(Math.max(...levels(left))).toBeLessThanOrEqual(100);
  });
});
