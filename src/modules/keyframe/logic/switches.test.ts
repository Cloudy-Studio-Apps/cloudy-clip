import { expect, it } from "vitest";
import type { KeyOwner } from "@/modules/animation";
import { presetEase, trackValue, type KeyEase, type KeyTrack } from "@/modules/project";
import type { KeySide } from "../keyframe.types";
import { SIDE_SWITCHES, switched } from "./switches";
import { sideHandle } from "./slopes";

const same = (time: number) => time;
const owner = { start: 0, end: 10, toKeyTime: same, toTimeline: same } as unknown as KeyOwner;

it("switches both ends of a segment whose two keys are picked", () => {
  const ease = presetEase("ease");
  const track: KeyTrack = {
    blend: "number",
    keys: [
      { id: "a", t: 0, value: 0, ease },
      { id: "b", t: 1_000_000, value: 100, smooth: true },
    ],
  };
  const refOf = (keyId: string) => ({ ownerId: "o", path: "p", keyId });
  const found = track.keys.map((key) => ({ ref: refOf(key.id), owner, track, key }));
  const { handles, hold } = SIDE_SWITCHES;
  expect(switched(found, ["in", "out"], handles)).toEqual([
    { key: refOf("a"), ease: { kind: "linear" } },
    { key: refOf("b"), smooth: false },
  ]);
  expect(switched(found, ["in", "out"], hold)).toEqual([
    { key: refOf("a"), ease: { kind: "hold" } },
  ]);
});

/** Two keys 1 s apart with this curve, and the same with a side's handle switched on. */
const between = (to: number, ease?: KeyEase): KeyTrack => ({
  blend: "number",
  keys: [
    { id: "a", t: 0, value: 0, ...(ease && { ease }) },
    { id: "b", t: 1_000_000, value: to },
  ],
});
const withHandle = (track: KeyTrack, side: KeySide): KeyTrack => {
  const at = sideHandle(owner, track, side === "out" ? 0 : 1, side)!;
  const [a, b] = track.keys;
  return { ...track, keys: [{ ...a!, ease: SIDE_SWITCHES.handles.on(at) }, b!] };
};
const played = (track: KeyTrack) =>
  Array.from({ length: 101 }, (_, i) => trackValue(track, i * 10_000) as number);

it("keeps the value between its keys when a handle comes out beside a long one", () => {
  for (const reach of [0.42, 0.7, 0.9, 0.95, 0.9995, 1]) {
    const longOut = between(100, { kind: "bezier", x1: reach, y1: 0, x2: 1, y2: 1 });
    const longIn = between(100, { kind: "bezier", x1: 0, y1: 0, x2: 1 - reach, y2: 1 });
    for (const track of [withHandle(longOut, "in"), withHandle(longIn, "out")]) {
      const values = played(track);
      expect(Math.min(...values), `${reach}`).toBeGreaterThanOrEqual(-0.01);
      expect(Math.max(...values), `${reach}`).toBeLessThanOrEqual(100.01);
    }
  }
  const straight = between(100);
  for (const side of ["in", "out"] as const) {
    const values = played(withHandle(straight, side));
    played(straight).forEach((v, i) => expect(values[i]).toBeCloseTo(v, 3));
  }
});

it("keeps the shape of the other handle between two equal keys", () => {
  const ease: KeyEase = { kind: "bezier", x1: 0.4, y1: 1.5, x2: 1, y2: 1 };
  const { keys } = withHandle(between(0, ease), "in");
  expect(keys[0]!.ease).toMatchObject({ kind: "bezier", x1: 0.4, y1: 1.5 });
});
