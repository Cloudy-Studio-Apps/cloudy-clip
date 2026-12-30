import { expect, it } from "vitest";
import type { KeyOwner } from "@/modules/animation";
import { presetEase, type KeyTrack } from "@/modules/project";
import { SIDE_SWITCHES, switched } from "./switches";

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
