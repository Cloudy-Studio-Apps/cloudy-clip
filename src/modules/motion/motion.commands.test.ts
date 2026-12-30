import { Film } from "lucide-react";
import { beforeEach, describe, expect, it } from "vitest";
import { createKernel, defineModule, defineModuleRef, type Kernel } from "@/core";
import { animationModule } from "@/modules/animation";
import {
  defineElement,
  defineSharedGroup,
  elementModule,
  elements,
  prop,
  sharedGroups,
} from "@/modules/element";
import { clipMixes } from "@/modules/preview";
import {
  createProjectModule,
  IDENTITY_COMPOSITE,
  IDENTITY_TRANSFORM,
  KEY_PATHS,
  placedClip,
  presetEase,
  projectRef,
  seedProject,
  splitMotion,
  type Clip,
  type KeyEase,
  type KeyTrack,
} from "@/modules/project";
import { setMotion, staggerMotion } from "./motion.commands";
import { motionModule } from "./motion.module";

const S = 1_000_000;

const element = (kind: string, supports: Record<string, true>) =>
  defineElement({
    kind,
    name: kind,
    source: "none",
    tracks: ["video"],
    supports,
    properties: { glow: prop.number() },
    defaults: () => ({ glow: 0 }),
    display: () => ({ icon: Film, color: "clip-video", label: kind, body: "none" }),
  });

const fixtures = defineModule({
  ref: defineModuleRef<Record<string, never>>("motion-test-fixtures"),
  name: "fixtures",
  tier: "feature",
  requires: ["element"],
  commands: [],
  mcpTools: [],
  setup({ contribute }) {
    contribute(
      elements,
      element("test.picture", { transform: true, composite: true }),
      element("test.bare", {}),
    );
    contribute(
      sharedGroups,
      defineSharedGroup({
        id: "transform",
        key: "transform",
        label: "Transform",
        order: 1,
        properties: { x: prop.number(), y: prop.number(), scale: prop.number() },
        defaults: () => ({ ...IDENTITY_TRANSFORM }),
      }),
      defineSharedGroup({
        id: "composite",
        key: "composite",
        label: "Composite",
        order: 2,
        properties: { opacity: prop.number({ min: 0, max: 1 }) },
        defaults: () => ({ ...IDENTITY_COMPOSITE }),
      }),
    );
    return { api: {} };
  },
});

/** What the commands don't use of a module: the real ones need the whole editor. */
const stub = (id: string, api: object = {}) =>
  defineModule({
    ref: defineModuleRef<object>(id),
    name: id,
    tier: "feature",
    commands: [],
    mcpTools: [],
    setup: () => ({ api }),
  });

const clip = (id: string, trackId: string, start: number, more: Partial<Clip> = {}): Clip => ({
  id,
  trackId,
  kind: "test.picture",
  start,
  sourceIn: 0,
  duration: 4 * S,
  props: {},
  ...more,
});

let kernel: Kernel;
const store = () => kernel.modules.require(projectRef).store;
const doc = () => store().getState();
const clipOf = (id: string) => doc().clips[id]!;
const change = (id: string, more: Partial<Clip>) =>
  store().api.setState((s) => ({ clips: { ...s.clips, [id]: { ...s.clips[id]!, ...more } } }));

async function set(
  input: Omit<Parameters<typeof setMotion.run>[1], "keys"> & { keys?: "replace" },
) {
  const result = await kernel.bus.run(setMotion, input);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

beforeEach(async () => {
  kernel = await createKernel();
  const track = { name: "", muted: false, hidden: false };
  await kernel.modules.loadAll([
    createProjectModule(
      seedProject({
        tracks: {
          v2: { ...track, id: "v2", kind: "video", clipIds: ["b"] },
          v1: { ...track, id: "v1", kind: "video", clipIds: ["a", "c", "bare"] },
          a1: { ...track, id: "a1", kind: "audio", clipIds: ["sound"] },
        },
        clips: {
          a: clip("a", "v1", 0),
          b: clip("b", "v2", 0),
          c: clip("c", "v1", 4 * S),
          bare: clip("bare", "v1", 8 * S, { kind: "test.bare" }),
          sound: clip("sound", "a1", 0),
        },
      }),
    ),
    animationModule,
    elementModule,
    fixtures,
    stub("keyframe", { curves: { ease: presetEase } }),
    ...["fonts", "media", "preview", "timeline", "inspector", "transform", "transition"].map((id) =>
      stub(id),
    ),
    motionModule,
  ]);
});

it("a preset on three clips and staggering them are two undo steps, and undoing both gives back the document", async () => {
  const before = doc();
  const clipIds = ["c", "a", "b"];
  await set({ clipIds, part: "in", preset: "slide" });
  await kernel.bus.run(staggerMotion, { clipIds, part: "in", gap: 0.2 * S });
  const delays = ["b", "a", "c"].map((id) => clipOf(id).motion!.in!.delay);
  expect(delays).toEqual([0, 0.2 * S, 0.4 * S]);
  kernel.history.undo();
  expect(clipOf("c").motion!.in).toMatchObject({ preset: "slide", delay: 0 });
  kernel.history.undo();
  expect(doc()).toEqual(before);
  expect(kernel.history.undo()).toBeFalsy();
});

it("a counted Loop on the right half of a cut plays its turns from there", async () => {
  const loop = { clipIds: ["a"], part: "loop" as const };
  /** The right half of a clip cut 3.5 s in: three turns of its Loop are past, and half of one. */
  const cut = async () => {
    await set({ ...loop, preset: "pulse" });
    const { motion, duration } = clipOf("a");
    change("a", { motion: splitMotion(doc(), { ...clipOf("a"), duration: 8 * S }, 3.5 * S).right });
    expect([motion!.loop!.delay, duration]).toEqual([0, 4 * S]);
  };
  const moves = (at: number) =>
    placedClip(doc(), clipOf("a"), at * S).transform!.scale > IDENTITY_TRANSFORM.scale;
  await cut();
  await set({ ...loop, times: 2 });
  expect([0.2, 1.3, 1.7].map(moves)).toEqual([true, true, false]);
  // Slower turns are still the same ones.
  await set({ ...loop, duration: 2 * S });
  expect([0.2, 2.6, 3.2].map(moves)).toEqual([true, true, false]);
  await cut();
  await set({ ...loop, preset: "pulse", times: 2 });
  expect([0.2, 1.3, 2.2].map(moves)).toEqual([true, true, false]);
});

it("a Loop cut in its rest counts from its next turn", async () => {
  const loop = { clipIds: ["a"], part: "loop" as const };
  await set({ ...loop, preset: "pulse", duration: S, rest: S });
  change("a", { motion: splitMotion(doc(), { ...clipOf("a"), duration: 8 * S }, 1.5 * S).right });
  await set({ ...loop, times: 1 });
  const moves = [0.2, 0.7, 2.7].map(
    (at) => placedClip(doc(), clipOf("a"), at * S).transform!.scale > IDENTITY_TRANSFORM.scale,
  );
  expect(moves).toEqual([false, true, false]);
});

it("staggers a Loop as long as its clips", async () => {
  const clipIds = ["a", "b", "c"];
  await set({ clipIds, part: "loop", preset: "turn" });
  await kernel.bus.run(staggerMotion, { clipIds, part: "loop", gap: 0.2 * S });
  expect(["b", "a", "c"].map((id) => clipOf(id).motion!.loop!.delay)).toEqual([
    0,
    0.2 * S,
    0.4 * S,
  ]);
});

it("a length set on a piece of In makes it whole, and only that", async () => {
  await set({ clipIds: ["a"], part: "in", preset: "slide", duration: 2 * S });
  const { right } = splitMotion(doc(), clipOf("a"), S);
  change("a", { motion: right });
  await set({ clipIds: ["a"], part: "in", blur: 0.5 });
  expect(clipOf("a").motion!.cut).toEqual(right!.cut);
  await set({ clipIds: ["a"], part: "in", duration: S });
  expect(clipOf("a").motion!.cut).toBeUndefined();
  expect(placedClip(doc(), clipOf("a"), 0).transform!.x).toBe(-doc().compositions.c1!.format.width);
});

it("a change of options keeps what was added, and the other way round", async () => {
  const slide = { clipIds: ["a"], part: "in" as const };
  await set({ ...slide, preset: "slide", add: { fade: true, turn: 20 } });
  await set({ ...slide, options: { direction: "up", distance: 0.5 } });
  const fade = { field: "opacity", away: 0 };
  expect(clipOf("a").motion!.in).toMatchObject({
    options: { direction: "up", distance: 0.5 },
    add: { fade: true, turn: 20 },
    channels: [{ field: "y", away: -0.5 }, fade, { field: "rotation", away: 20 }],
  });
  await set({ ...slide, add: { turn: null } });
  expect(clipOf("a").motion!.in!.channels).toEqual([{ field: "y", away: -0.5 }, fade]);
  await set({ ...slide, add: null });
  expect(clipOf("a").motion!.in!.add).toBeUndefined();
  expect(clipOf("a").motion!.in!.channels).toEqual([{ field: "y", away: -0.5 }]);
});

it.each([
  ["motion.clip_not_found", { clipIds: ["a", "gone"], preset: "slide" }],
  ["motion.unsupported", { clipIds: ["a", "bare"], preset: "slide" }],
  ["motion.unsupported", { clipIds: ["a", "sound"], preset: "slide" }],
  ["motion.unknown_preset", { clipIds: ["a"], preset: "nope" }],
  ["motion.wrong_part", { clipIds: ["a"], preset: "pulse" }],
  ["motion.wrong_part", { clipIds: ["a"], preset: "slide", rest: S }],
  ["motion.no_part", { clipIds: ["a"], duration: S }],
  ["motion.invalid_options", { clipIds: ["a"], preset: "slide", options: { distance: 9 } }],
  ["keyframe.unknown_curve", { clipIds: ["a"], preset: "slide", ease: "nope" }],
  [
    "motion.invalid_options",
    {
      clipIds: ["a"],
      preset: "slide",
      ease: { kind: "value", x1: 0, v1: 0, x2: 1, v2: 0 } satisfies KeyEase,
    },
  ],
])("fails with %s and changes nothing", async (code, input) => {
  change("a", { animation: { [KEY_PATHS.x]: track([0.1, 5], [3, 9]) } });
  const before = doc();
  const result = await kernel.bus.run(setMotion, { part: "in", keys: "replace", ...input });
  expect(result).toMatchObject({ ok: false, error: { code } });
  expect(doc()).toEqual(before);
});

const track = (...points: [at: number, value: number, ease?: KeyEase][]): KeyTrack => ({
  blend: "number",
  shared: true,
  keys: points.map(([at, value, ease], i) => ({ id: `k${i}`, t: at * S, value, ease })),
});

describe("keys: replace", () => {
  const ease = presetEase("ease")!;
  const x = track([0.1, 0, ease], [0.3, 80, ease], [2, 200, ease], [3.8, 500]);
  const glow: KeyTrack = { ...track([0.2, 1], [3.9, 7]), shared: undefined };
  /** Where the clip is without its motion, every 50 ms from a time to another. */
  const places = (from: number, to: number) => {
    const still = { ...clipOf("a"), motion: undefined };
    return Array.from({ length: Math.round((to - from) * 20) }, (_, i) => {
      const { transform, composite, props } = placedClip(doc(), still, (from + i / 20) * S);
      return [transform, composite, props] as const;
    });
  };

  it.each([
    ["in", "slide", 0, 0.6, 0.6, 4],
    ["out", "slide", 3.4, 4, 0, 3.4],
  ] as const)("%s deletes only its stretch", async (part, preset, from, to, restFrom, restTo) => {
    change("a", { animation: { [KEY_PATHS.x]: x, glow } });
    const rest = places(restFrom, restTo);
    const result = await set({ clipIds: ["a"], part, preset, keys: "replace" });
    expect(result.overlaps).toEqual({ a: [KEY_PATHS.x] });
    const kept = places(restFrom, restTo);
    kept.forEach(([transform, composite, props], i) => {
      expect(transform!.x).toBeCloseTo(rest[i]![0]!.x, 3);
      expect([composite, props]).toEqual(rest[i]!.slice(1));
    });
    const keys = clipOf("a").animation![KEY_PATHS.x]!.keys;
    expect(keys.some(({ t }) => t >= from * S && t < to * S)).toBe(false);
    expect(new Set(places(from, to).map(([transform]) => transform!.x)).size).toBe(1);
    expect(clipOf("a").animation!.glow).toEqual(glow);
  });

  it("a stretch with every key leaves the value it had after it, in one undo step", async () => {
    change("a", { animation: { [KEY_PATHS.x]: track([0.1, 0], [0.3, 80]) } });
    const before = doc();
    await set({ clipIds: ["a"], part: "in", preset: "slide", keys: "replace" });
    expect(clipOf("a").animation).toBeUndefined();
    expect(clipOf("a").transform!.x).toBe(80);
    kernel.history.undo();
    expect(doc()).toEqual(before);
  });

  it("keys hidden before a trimmed clip stay, and the stretch stands still", async () => {
    change("a", {
      animationOrigin: S,
      animation: { [KEY_PATHS.x]: track([0, 5], [1.2, 80], [3, 9]) },
    });
    const rest = places(0.6, 4);
    await set({ clipIds: ["a"], part: "in", preset: "slide", keys: "replace" });
    places(0.6, 4).forEach(([transform], i) => expect(transform!.x).toBeCloseTo(rest[i]![0]!.x, 3));
    expect(new Set(places(0, 0.6).map(([transform]) => transform!.x)).size).toBe(1);
    expect(clipOf("a").animation![KEY_PATHS.x]!.keys[0]).toMatchObject({ t: 0, value: 5 });
  });

  it("leaves keys it can't delete without changing the rest", async () => {
    const animation = {
      [KEY_PATHS.x]: track([0.1, 0, presetEase("bounce")], [2, 80]),
      [KEY_PATHS.y]: { ...track([0.1, 0], [0.3, 80]), after: "loop" as const },
    };
    change("a", { animation });
    const result = await set({ clipIds: ["a"], part: "in", preset: "slide", keys: "replace" });
    expect(result.overlaps).toEqual({ a: [KEY_PATHS.x, KEY_PATHS.y] });
    expect(result.kept).toEqual({ a: { [KEY_PATHS.x]: "curve", [KEY_PATHS.y]: "repeats" } });
    expect(clipOf("a").animation).toEqual(animation);
    // Nothing is different the second time.
    const again = await set({ clipIds: ["a"], part: "in", preset: "slide", keys: "replace" });
    expect(again.clips).toEqual([]);
  });

  it("leaves the keys where a transition plays instead", async () => {
    const animation = { [KEY_PATHS.x]: track([0.1, 0], [3, 80]) };
    change("c", { animation });
    store().api.setState(() => ({
      junctions: {
        j: {
          id: "j",
          kind: "transition",
          trackId: "v1",
          leftClipId: "a",
          rightClipId: "c",
          duration: S,
          props: {},
        },
      },
    }));
    const result = await set({ clipIds: ["c"], part: "in", preset: "slide", keys: "replace" });
    expect(result.overlaps).toEqual({});
    expect(clipOf("c").animation).toEqual(animation);
  });
});

it("a length and a curve of null are each clip's preset's own, in one undo step", async () => {
  await set({ clipIds: ["a"], part: "in", preset: "slide", duration: 2 * S, ease: "bounce" });
  await set({ clipIds: ["b"], part: "in", preset: "pop", duration: 2 * S, ease: "bounce" });
  const before = doc();
  await set({ clipIds: ["a", "b"], part: "in", duration: null, ease: null });
  const now = (id: string) => {
    const { duration, ease } = clipOf(id).motion!.in!;
    return { duration, ease };
  };
  expect(now("a")).toEqual({ duration: 0.6 * S, ease: presetEase("snap") });
  expect(now("b")).toEqual({ duration: 0.45 * S, ease: presetEase("overshoot") });
  await kernel.history.undo();
  expect(doc()).toEqual(before);
});

it.each([
  ["with room beside it", 0.3, 1.2],
  ["with less room than the new part takes", 0.9, 1],
  ["with none", 1.5, 1],
])("a new In leaves a cut piece of Out as it was: %s", async (_, cutAt, duration) => {
  await set({ clipIds: ["a"], part: "out", preset: "fade", duration: 2.8 * S });
  // The right half of a cut, cut again at its end.
  const right = { ...clipOf("a"), duration: (4 - cutAt) * S, start: cutAt * S };
  right.motion = splitMotion(doc(), clipOf("a"), cutAt * S).right;
  const piece = { ...right, motion: splitMotion(doc(), right, duration * S).left };
  change("a", { ...piece, duration: duration * S });
  const plays = () =>
    Array.from({ length: 10 }, (_, i) => {
      const at = clipOf("a").start + (duration - 0.02 * i - 0.01) * S;
      return placedClip(doc(), clipOf("a"), at).composite!.opacity;
    });
  const before = plays();
  await set({ clipIds: ["a"], part: "in", preset: "slide" });
  expect(clipOf("a").motion!.in).toBeDefined();
  expect(plays()).toEqual(before);
});

it("a cut changes nothing of what redraws a clip", async () => {
  await set({ clipIds: ["a"], part: "in", preset: "blur", duration: 1.5 * S, blur: 0.5 });
  await set({ clipIds: ["a"], part: "loop", preset: "glitch-loop", duration: 0.7 * S });
  const whole = clipOf("a");
  const box = { x: 0, y: 0, width: 100, height: 100 };
  const drawn = (one: Clip, time: number) =>
    kernel.points.get(clipMixes).flatMap(({ at }) => {
      const frame = at(one, time, doc());
      const room = frame?.reach?.({ width: 100, height: 100, scale: 1, box });
      return frame ? [{ ...frame, reach: room }] : [];
    });
  const offset = 1.1 * S;
  const { left, right } = splitMotion(doc(), whole, offset);
  const halves = [
    { ...whole, duration: offset, motion: left },
    { ...whole, id: "right", start: offset, duration: whole.duration - offset, motion: right },
  ];
  for (let time = 0; time < 4 * S; time += 0.05 * S) {
    const expected = drawn(whole, time).map((frame) => ({
      ...frame,
      progress: expect.closeTo(frame.progress, 6),
      elapsed: expect.closeTo(frame.elapsed, 6),
    }));
    expect(drawn(halves[time < offset ? 0 : 1]!, time)).toEqual(expected);
  }
  expect(drawn(whole, 0.4 * S)).toHaveLength(3);
});
