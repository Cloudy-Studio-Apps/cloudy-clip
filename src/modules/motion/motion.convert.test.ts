import { beforeEach, expect, it } from "vitest";
import type { Kernel } from "@/core";
import {
  clipComposite,
  clipPlacement,
  clipSpace,
  clipTransform,
  formatOf,
  KEY_PATHS,
  NO_FOLLOW,
  placedClip,
  presetEase,
  projectRef,
  splitMotion,
  type Clip,
  type KeyTrack,
  type MotionPart,
  type ProjectState,
} from "@/modules/project";
import { setMotion } from "./motion.commands";
import { convertMotion } from "./motion.convert.command";
import { createMotionKernel } from "./motion.testing";

const S = 1_000_000;
const OPACITY = "composite.opacity";

let kernel: Kernel;
const store = () => kernel.modules.require(projectRef).store;
const doc = () => store().getState();
const clipOf = (id: string) => doc().clips[id]!;
const change = (id: string, more: Partial<Clip>) =>
  store().api.setState((s) => ({ clips: { ...s.clips, [id]: { ...s.clips[id]!, ...more } } }));
type Change = Omit<Parameters<typeof setMotion.run>[1], "keys" | "clipIds" | "part">;
async function set(part: MotionPart, more: Change, clipIds = ["a"]) {
  const result = await kernel.bus.run(setMotion, { clipIds, part, ...more });
  if (!result.ok) throw new Error(result.error.message);
}
const convert = (part: MotionPart, clipIds = ["a"]) =>
  kernel.bus.run(convertMotion, { clipIds, part });

const track = (
  ...points: [at: number, value: number, ease?: KeyTrack["keys"][0]["ease"]][]
): KeyTrack => ({
  blend: "number",
  shared: true,
  keys: points.map(([at, value, ease], i) => ({
    id: `k${i}`,
    t: at * S,
    value,
    ...(ease && { ease }),
  })),
});

/** The clip's picture on every frame and half way to the next. */
function shown(state: ProjectState, id: string) {
  const clip = state.clips[id]!;
  const format = formatOf(state, clip);
  const step = S / format.fps / 2;
  return Array.from({ length: Math.ceil(clip.duration / step) }, (_, i) => {
    const at = placedClip(state, clip, clip.start + Math.round(i * step));
    const transform = clipTransform(at);
    const { cx, cy, height } = clipPlacement(
      format,
      { width: 400, height: 200 },
      transform,
      "none",
    );
    const { rotation, about } = transform;
    return {
      cx,
      cy,
      scale: height / 200,
      rotation: rotation + (about?.rotation ?? 0),
      opacity: clipComposite(at).opacity,
      ...clipSpace(at),
    };
  });
}

/** Degrees apart, whole turns aside. */
const apart = (a: number, b: number) => Math.abs(a - b - Math.round((a - b) / 360) * 360);

function expectSame(now: ReturnType<typeof shown>, before: ReturnType<typeof shown>) {
  const off = now.flatMap((one, i) => {
    const was = before[i]!;
    const turn = apart(one.rotation, was.rotation);
    const unseen = one.opacity === 0 && was.opacity === 0;
    const same =
      Math.abs(one.opacity - was.opacity) < 0.005 &&
      (unseen ||
        (Math.abs(one.cx - was.cx) < 0.5 &&
          Math.abs(one.cy - was.cy) < 0.5 &&
          Math.abs(one.scale - was.scale) < 0.005 &&
          turn < 0.1 &&
          apart(one.turn, was.turn) < 0.1 &&
          apart(one.tilt, was.tilt) < 0.1 &&
          Math.abs(one.depth - was.depth) < 0.5));
    return same ? [] : [{ i, one, was }];
  });
  expect(off).toEqual([]);
}

/** Converts, compares the picture and takes it back; gives how many keys each field got. */
async function converts(part: MotionPart, id = "a") {
  const before = doc();
  const result = await convert(part);
  if (!result.ok) throw new Error(result.error.message);
  const clip = clipOf(id);
  expect(clip.motion?.[part]).toBeUndefined();
  expectSame(shown(doc(), id), shown(before, id));
  const keys = Object.fromEntries(
    Object.entries(clip.animation ?? {}).map(([path, { keys }]) => [path, keys.length]),
  );
  await kernel.history.undo();
  expect(doc()).toEqual(before);
  return { keys, ...result.value };
}

beforeEach(async () => {
  kernel = await createMotionKernel();
});

/** Keys on every field a part moves, with curves that can be cut and one that can't, and one that comes and goes. */
function keyed() {
  const ease = presetEase("ease");
  change("a", {
    transform: { ...clipTransform(clipOf("a")), scaleX: -1, pivotX: 0.3 },
    composite: { ...clipComposite(clipOf("a")), opacity: 0.6 },
    animation: {
      [KEY_PATHS.x]: track([0.1, 0, ease], [0.5, 80, ease], [3.2, 200, ease], [3.8, 500]),
      [KEY_PATHS.y]: { ...track([0, 0, ease], [0.7, 90]), after: "pingpong" },
      [KEY_PATHS.scale]: track([0.2, 1, presetEase("bounce")], [3.7, 2]),
      [KEY_PATHS.rotation]: track([1, 20], [3, -40]),
    },
  });
}

it.each<[string, MotionPart, () => Promise<unknown> | void]>([
  [
    "an In over keys",
    "in",
    async () => {
      keyed();
      await set("in", { preset: "spin" });
    },
  ],
  [
    "an Out over keys that come and go",
    "out",
    async () => {
      keyed();
      await set("out", { preset: "drop" });
    },
  ],
  [
    "a Loop over keys",
    "loop",
    async () => {
      keyed();
      await set("loop", { preset: "shake" });
    },
  ],
  ["one that leaves early", "out", () => set("out", { preset: "pop", delay: 0.5 * S })],
  [
    "a point it grows from, beside a Loop, on a path",
    "in",
    async () => {
      const point = { inX: 0, inY: 0, outX: 0, outY: 0 };
      store().api.setState({
        paths: {
          p: {
            id: "p",
            compositionId: "c1",
            name: "",
            closed: false,
            delay: 0,
            points: [
              { x: -200, y: 0, ...point },
              { x: 200, y: 90, ...point },
            ],
          },
        },
      });
      change("a", {
        follow: { ...NO_FOLLOW, pathId: "p", orient: true },
        animation: { [KEY_PATHS.progress]: track([0, 0], [4, 1]) },
      });
      await set("in", { preset: "spin", origin: { x: -0.5, y: 0.5 } });
      await set("loop", { preset: "sway" });
    },
  ],
  [
    "turns that are counted, with a rest",
    "loop",
    () => set("loop", { preset: "blink", times: 2, rest: 0.4 * S }),
  ],
  [
    "the right half of a cut Loop",
    "loop",
    async () => {
      await set("loop", { preset: "shake" });
      change("a", {
        motion: splitMotion(doc(), { ...clipOf("a"), duration: 8 * S }, 3.1 * S).right,
      });
    },
  ],
  [
    "a piece of a cut Spring",
    "in",
    async () => {
      await set("in", { preset: "spring", duration: 2 * S });
      change("a", { motion: splitMotion(doc(), clipOf("a"), 0.5 * S).right });
    },
  ],
  [
    "another speed",
    "in",
    async () => {
      change("a", { speed: { rate: 2.5, pitchCorrection: true, reversed: true } });
      await set("in", { preset: "rise", delay: 0.2 * S });
    },
  ],
  [
    "a speed ramp",
    "loop",
    async () => {
      change("a", { animation: { [KEY_PATHS.speed]: track([0, 1], [3, 3]) } });
      await set("loop", { preset: "float" });
    },
  ],
  ["a Flip In", "in", () => set("in", { preset: "flip" })],
  ["a Lean Out", "out", () => set("out", { preset: "lean" })],
  [
    "a repeating Sway 3D around the clip's own turn",
    "loop",
    async () => {
      change("a", { space: { turn: 25, tilt: 0, depth: 100 } });
      await set("loop", { preset: "sway-3d", duration: 1.5 * S });
    },
  ],
  ["a repeating Turntable", "loop", () => set("loop", { preset: "turntable", duration: 1.5 * S })],
  [
    "a Turntable over keys on turn",
    "loop",
    async () => {
      change("a", {
        animation: { [KEY_PATHS.turn]: { ...track([0, 0], [4, 40]), wrap: 360 } },
      });
      await set("loop", { preset: "turntable", duration: 1.5 * S });
    },
  ],
])("%s plays the same as keys", async (_, part, make) => {
  await make();
  await converts(part);
});

it("a Loop alone becomes one turn that repeats", async () => {
  await set("loop", { preset: "shake" });
  const { keys, overlaps } = await converts("loop");
  expect(overlaps).toEqual({});
  expect(Math.max(...Object.values(keys))).toBeLessThanOrEqual(8);
});

it("over keys that start over each lap jumps where they do, with no keys to spare", async () => {
  const laps = { ...track([0, 0], [1, 200]), after: "loop" as const };
  change("a", { animation: { [KEY_PATHS.x]: laps } });
  await set("in", { preset: "slide" });
  expect((await converts("in")).keys[KEY_PATHS.x]).toBeLessThanOrEqual(20);

  await convert("in");
  const now = clipOf("a");
  const x = (t: number) => clipTransform(placedClip(doc(), now, now.start + t)).x;
  expect(x(S)).toBeCloseTo(200);
  expect(x(S + 1)).toBeCloseTo(0, 1);
});

it("a key past the part that jumps at once stays as it was", async () => {
  const jump = presetEase("jump");
  change("a", { animation: { [KEY_PATHS.x]: track([2, 38, jump], [3, -290]) } });
  const last = clipOf("a").animation![KEY_PATHS.x]!.keys;
  await set("in", { preset: "slide" });
  expect((await converts("in")).overlaps).toEqual({});
  await convert("in");
  expect(clipOf("a").animation![KEY_PATHS.x]!.keys.slice(-2)).toEqual(last);
});

it("parts shrunk to fit play the same, and the one that stays keeps its time", async () => {
  await set("in", { preset: "slide", duration: 4 * S });
  await set("out", { preset: "drop", duration: 4 * S });
  await converts("in");
  await converts("out");
});

it("names the fields whose keys it rewrites, and only those", async () => {
  change("a", {
    animation: { [KEY_PATHS.x]: track([0.1, 0], [0.3, 80]), [OPACITY]: track([2, 1], [3, 0]) },
  });
  await set("in", { preset: "rise", options: { direction: "left" } });
  expect((await converts("in")).overlaps).toEqual({ a: [KEY_PATHS.x] });
});

it.each<[string, () => Promise<unknown> | void]>([
  ["a mask", () => set("in", { preset: "flash" }, ["b"])],
  [
    "a hold",
    async () => {
      await set("in", { preset: "slide" }, ["b"]);
      change("b", { motion: { ...clipOf("b").motion, held: true } });
    },
  ],
  [
    "more than a key can hold",
    async () => {
      change("b", { transform: { ...clipTransform(clipOf("b")), scale: 15 } });
      await set("in", { preset: "zoom" }, ["b"]);
    },
  ],
])("%s on one clip changes none", async (_, make) => {
  await set("in", { preset: "slide" });
  await make();
  const before = doc();
  expect(await convert("in", ["a", "b"])).toMatchObject({
    ok: false,
    // Which of them it is.
    error: { code: "motion.not_convertible", message: expect.stringMatching(/^.+: /) },
  });
  expect(doc()).toEqual(before);
});

it("a part a transition replaces can't be keys", async () => {
  await set("in", { preset: "slide" }, ["c"]);
  store().api.setState({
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
  });
  expect(await convert("in", ["c"])).toMatchObject({ error: { code: "motion.not_convertible" } });
});

it("an element without space can't take a 3D preset", async () => {
  change("a", { kind: "test.flat" });
  expect(
    await kernel.bus.run(setMotion, { clipIds: ["a"], part: "in", preset: "flip" }),
  ).toMatchObject({ ok: false, error: { code: "motion.unsupported" } });
  expect(clipOf("a").motion).toBeUndefined();
});
