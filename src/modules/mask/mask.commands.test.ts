import { Film } from "lucide-react";
import { beforeEach, describe, expect, it } from "vitest";
import { createKernel, defineModule, defineModuleRef, type Kernel } from "@/core";
import { animationModule } from "@/modules/animation";
import { defineElement, elementModule, elements, prop } from "@/modules/element";
import { clearKeys, keyframeModule, removeKeys, setKey, setKeys } from "@/modules/keyframe";
import {
  animatedClip,
  createProjectModule,
  IDENTITY_TRANSFORM,
  insertPoint,
  maskOutline,
  projectRef,
  segmentAt,
  seedProject,
  trackValue,
  type Clip,
  type KeyTrack,
  type KeyValue,
  type PathPoint,
} from "@/modules/project";
import { diamondPaths } from "./logic/keys";
import { addMask, removeMasks, reorderMask, updateMask } from "./mask.commands";
import { setMatte } from "./mask.matte.commands";
import { animatePoint } from "./mask.point.command";
import { convertMask, setPoints } from "./mask.points.commands";
import { maskModule } from "./mask.module";

const S = 1_000_000;

const picture = defineElement({
  kind: "test.picture",
  name: "Picture",
  source: "none",
  tracks: ["video"],
  picture: { fit: "contain", source: "media" },
  properties: { content: prop.string() },
  defaults: () => ({ content: "" }),
  display: () => ({ icon: Film, color: "clip-video", label: "Picture", body: "none" }),
});

const fixtures = defineModule({
  ref: defineModuleRef<Record<string, never>>("mask-test-fixtures"),
  name: "fixtures",
  tier: "feature",
  requires: ["element"],
  commands: [],
  mcpTools: [],
  setup({ contribute }) {
    contribute(elements, picture);
    return { api: {} };
  },
});

const stub = (id: string) =>
  defineModule({
    ref: defineModuleRef<Record<string, never>>(id),
    name: id,
    tier: "feature",
    commands: [],
    mcpTools: [],
    setup: () => ({ api: {} }),
  });

const pictureClip = (id: string, trackId: string): Clip => ({
  id,
  trackId,
  kind: "test.picture",
  start: 0,
  sourceIn: 0,
  duration: 2 * S,
  props: {},
  transform: { ...IDENTITY_TRANSFORM },
});

const COORDS = ["x", "y", "inX", "inY", "outX", "outY"] as const;
const track = (a: number, b: number): KeyTrack => ({
  shared: true,
  blend: "number",
  keys: [
    { id: "ka", t: 0, value: a },
    { id: "kb", t: S, value: b },
  ],
});

/** A clip with a path mask "m" of `n` points "p1".."pn", every coordinate keyed at 0 and 1 s. */
function keyedPathClip(id: string, n: number): Clip {
  const ids = Array.from({ length: n }, (_, i) => `p${i + 1}`);
  const at = (i: number, grow: number): PathPoint => {
    const turn = (2 * Math.PI * i) / n;
    const r = 100 * grow;
    return {
      x: r * Math.cos(turn),
      y: r * Math.sin(turn) * (grow > 1 ? 0.5 : 1),
      inX: 10 * grow,
      inY: -20,
      outX: -10,
      outY: 20 * grow,
    };
  };
  const animation: Record<string, KeyTrack> = {};
  ids.forEach((pid, i) => {
    for (const c of COORDS)
      animation[`masks.m.shape.points.${pid}.${c}`] = track(at(i, 1)[c], at(i, 2)[c]);
  });
  return {
    ...pictureClip(id, "v1"),
    masks: {
      m: {
        id: "m",
        name: "Mask 1",
        color: "orange",
        mode: "add",
        opacity: 1,
        feather: 0,
        expansion: 0,
        x: 0,
        y: 0,
        rotation: 0,
        shape: {
          kind: "path",
          scale: 1,
          points: Object.fromEntries(ids.map((pid, i) => [pid, at(i, 1)])),
          pointOrder: ids,
        },
      },
    },
    maskOrder: ["m"],
    animation,
  };
}

const SHAPE = "masks.m.shape.points";
const EASE = { kind: "bezier", x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 } as const;

/** The clip with one track of whole shapes in place of its per-point ones, but for the points in `own`. */
function shapeClip(id: string, clip: Clip, own: string[] = []): Clip {
  const shape = clip.masks!.m!.shape;
  if (shape.kind !== "path") throw new Error("not a path");
  const at = (pid: string, c: string, t: number) =>
    trackValue(clip.animation![`${SHAPE}.${pid}.${c}`]!, t);
  const kept = Object.entries(clip.animation!).filter(([path]) =>
    own.some((pid) => path.startsWith(`${SHAPE}.${pid}.`)),
  );
  const times = [...new Set(Object.values(clip.animation!).flatMap((x) => x.keys.map((k) => k.t)))];
  const value = (t: number): KeyValue =>
    Object.fromEntries(
      shape.pointOrder.map((pid) => [
        pid,
        Object.fromEntries(COORDS.map((c) => [c, own.includes(pid) ? 7 : at(pid, c, t)])),
      ]),
    );
  const keys = times
    .sort((a, b) => a - b)
    .map((t) => ({ id: `s${t}`, t, value: value(t), ease: EASE }));
  return {
    ...clip,
    id,
    animation: { [SHAPE]: { shared: true, blend: "mix", keys }, ...Object.fromEntries(kept) },
  };
}

/** The track eased, and played back and forth after its last key. */
const bouncing = (track: KeyTrack): KeyTrack => ({
  ...track,
  after: "pingpong",
  keys: track.keys.map((key) => ({ ...key, ease: EASE })),
});

/** The path points of mask "m" in order, at timeline time `t`. */
function pointsAt(clip: Clip, t: number): PathPoint[] {
  const shape = animatedClip(clip, t).masks!.m!.shape;
  if (shape.kind !== "path") throw new Error("not a path");
  return shape.pointOrder.map((pid) => shape.points[pid]!);
}

let kernel: Kernel;
const doc = () => kernel.modules.require(projectRef).store.getState();

type Result = Promise<{ ok: true; value: unknown } | { ok: false; error: { code: string } }>;
async function ok<T>(promise: Result) {
  const result = await promise;
  if (!result.ok) throw new Error(`command failed: ${result.error.code}`);
  return result.value as T;
}
async function code(promise: Result) {
  const result = await promise;
  if (result.ok) throw new Error("expected a failure");
  return result.error.code;
}

const ellipse = async (clipId: string) =>
  (
    await ok<{ maskIds: Record<string, string> }>(
      kernel.bus.run(addMask, { clipIds: [clipId], preset: "ellipse" }),
    )
  ).maskIds[clipId]!;

beforeEach(async () => {
  kernel = await createKernel();
  const state = seedProject();
  state.tracks.v2 = { ...state.tracks.v1!, id: "v2", name: "Video 2", clipIds: ["b"] };
  state.tracks.v1!.clipIds.push("a");
  state.tracks.a1!.clipIds.push("s");
  state.compositions.c1!.trackOrder = ["v1", "v2", "a1"];
  state.clips.a = pictureClip("a", "v1");
  state.clips.b = pictureClip("b", "v2");
  state.tracks.v1!.clipIds.push("k");
  state.clips.k = {
    ...pictureClip("k", "v1"),
    masks: {
      m1: {
        id: "m1",
        name: "Mask 1",
        color: "orange",
        mode: "add",
        opacity: 1,
        feather: 0,
        expansion: 0,
        x: 0,
        y: 0,
        rotation: 0,
        shape: { kind: "ellipse", width: 100, height: 100 },
      },
    },
    maskOrder: ["m1"],
    animation: {
      "masks.m1.feather": {
        shared: true,
        blend: "number",
        keys: [{ id: "k1", t: 0, value: 25, ease: { kind: "linear" } }],
      },
      "masks.m1.shape.width": bouncing(track(100, 300)),
    },
  };
  state.tracks.v1!.clipIds.push("t", "q");
  state.clips.t = { ...keyedPathClip("t", 3), start: 4 * S };
  // A step 1 µs after the first key, as keyframe.writeSpan leaves at a span's edge.
  state.clips.t.animation!["masks.m.shape.points.p1.x"]!.keys.splice(1, 0, {
    id: "kc",
    t: 1,
    value: 500,
  });
  state.clips.q = { ...keyedPathClip("q", 4), start: 6 * S };
  state.tracks.v1!.clipIds.push("ts", "to", "qs", "qo");
  state.clips.ts = { ...shapeClip("ts", state.clips.t), start: 10 * S };
  state.clips.to = { ...shapeClip("to", state.clips.t, ["p2"]), start: 12 * S };
  state.clips.qs = { ...shapeClip("qs", state.clips.q), start: 14 * S };
  state.clips.qo = { ...shapeClip("qo", state.clips.q, ["p2"]), start: 16 * S };
  state.tracks.v1!.clipIds.push("ql", "qp");
  const tracks = Object.entries(state.clips.q.animation!);
  const alike = tracks.map(([path, x]) => [path, bouncing(x)]);
  const onlyP2 = tracks.filter(([path]) => path.includes(".p2."));
  const { q } = state.clips;
  state.clips.ql = { ...q, id: "ql", start: 18 * S, animation: Object.fromEntries(alike) };
  state.clips.qp = { ...q, id: "qp", start: 20 * S, animation: Object.fromEntries(onlyP2) };
  state.tracks.v1!.clipIds.push("u");
  state.clips.u = {
    ...pictureClip("u", "v1"),
    start: 8 * S,
    masks: {
      m: {
        id: "m",
        name: "Auto",
        color: "orange",
        mode: "add",
        opacity: 1,
        feather: 0,
        expansion: 0,
        x: 0,
        y: 0,
        rotation: 0,
        shape: {
          kind: "auto",
          prompts: [{ at: 0, points: [{ x: 0.5, y: 0.5, include: true }] }],
          range: null,
          quality: "faster",
          refine: { consistency: 30, cleanup: 20, edge: 0 },
        },
      },
    },
    maskOrder: ["m"],
  };
  state.clips.s = { ...pictureClip("s", "a1"), kind: "test.picture" };
  await kernel.modules.loadAll([
    createProjectModule(state),
    animationModule,
    elementModule,
    stub("preview"),
    stub("inspector"),
    stub("timeline"),
    stub("transform"),
    stub("path"),
    fixtures,
    keyframeModule,
    maskModule,
  ]);
});

describe("masks", () => {
  it("adds an ellipse to two clips in one undo step", async () => {
    const before = doc();
    await ok(kernel.bus.run(addMask, { clipIds: ["a", "b"], preset: "ellipse" }));
    expect(doc().clips.a!.maskOrder).toHaveLength(1);
    expect(doc().clips.b!.maskOrder).toHaveLength(1);
    kernel.history.undo();
    expect(doc()).toEqual(before);
  });

  it("refuses a mask on an audio clip", async () => {
    const before = doc();
    expect(await code(kernel.bus.run(addMask, { clipIds: ["a", "s"], preset: "ellipse" }))).toBe(
      "mask.not_picture",
    );
    expect(doc()).toBe(before);
  });

  it("updating a keyed feather without at fails and with at writes a key", async () => {
    const patch = { feather: 40, opacity: 0.5 };
    const input = { clipId: "k", maskId: "m1", patch };
    expect(await code(kernel.bus.run(updateMask, input))).toBe("mask.animated");
    await ok(kernel.bus.run(updateMask, { ...input, at: S }));
    const clip = doc().clips.k!;
    expect(clip.animation!["masks.m1.feather"]!.keys).toHaveLength(2);
    expect(clip.masks!.m1!.opacity).toBe(0.5);
  });

  it("removing the last mask leaves no masks and no mask keys", async () => {
    await ok(kernel.bus.run(removeMasks, { clipId: "k", maskIds: [] }));
    const clip = doc().clips.k!;
    expect(clip.masks).toBeUndefined();
    expect(clip.maskOrder).toBeUndefined();
    expect(clip.animation).toBeUndefined();
  });

  it("removing from a clip with no masks does nothing", async () => {
    const before = doc();
    await ok(kernel.bus.run(removeMasks, { clipId: "a", maskIds: [] }));
    expect(doc()).toBe(before);
  });

  it("reorders masks", async () => {
    const first = await ellipse("a");
    const second = await ellipse("a");
    await ok(kernel.bus.run(reorderMask, { clipId: "a", maskId: second, index: 0 }));
    expect(doc().clips.a!.maskOrder).toEqual([second, first]);
  });

  it("sets a matte, refuses its own track and a chain", async () => {
    expect(await code(kernel.bus.run(setMatte, { clipIds: ["a"], trackId: "v1" }))).toBe(
      "mask.own_track",
    );
    await ok(kernel.bus.run(setMatte, { clipIds: ["b"], trackId: "v1" }));
    expect(doc().clips.b!.matte).toEqual({ trackId: "v1", by: "alpha" });
    expect(await code(kernel.bus.run(setMatte, { clipIds: ["a"], trackId: "v2" }))).toBe(
      "mask.matte_chain",
    );
    await ok(kernel.bus.run(setMatte, { clipIds: ["b"], trackId: null }));
    expect(doc().clips.b!.matte).toBeUndefined();
    const before = doc();
    // Both clips in one call: the one on the matte track would be matted by its own track.
    expect(await code(kernel.bus.run(setMatte, { clipIds: ["a", "b"], trackId: "v2" }))).toBe(
      "mask.own_track",
    );
    expect(doc()).toBe(before);
  });

  const BETWEEN = [0.1, 0.3, 0.5, 0.7, 0.9].map((u) => u * S);

  it.each([
    ["per-point tracks", "t", 0, []],
    ["per-point tracks that move alike", "ql", 1, [...BETWEEN, 1.5 * S]],
    ["the closing segment of those", "ql", 3, [...BETWEEN, 1.5 * S]],
    ["one shape track", "ts", 0, BETWEEN],
    ["its closing segment", "ts", 2, BETWEEN],
    ["a point on its own", "to", 0, []],
    ["away from a point on its own", "qo", 3, BETWEEN],
  ])("inserting a point keeps every shape of an animated path: %s", async (_, id, i, between) => {
    const clip = doc().clips[id]!;
    const line = pointsAt(clip, clip.start);
    const ids: (string | undefined)[] = line.map((_, j) => `p${j + 1}`);
    const insertAt = { after: ids[i]!, t: 0.5 };
    ids.splice(i + 1, 0, undefined);
    const points = insertPoint(line, i, 0.5).map((p, j) => ({ ...p, id: ids[j] }));
    const { pointIds } = await ok<{ pointIds: string[] }>(
      kernel.bus.run(setPoints, { clipId: id, maskId: "m", points, insertAt, at: clip.start }),
    );
    const after = doc().clips[id]!;
    const added = pointIds[i + 1]!;
    expect(Object.keys(after.animation!).filter((path) => path.includes(added))).toEqual([]);
    for (const time of [0, 1, S, ...between]) {
      const old = pointsAt(clip, clip.start + time);
      const now = pointsAt(after, clip.start + time);
      expect(now).toHaveLength(line.length + 1);
      for (let s = 0; s < line.length; s++) {
        for (let k = 0; k <= 32; k++) {
          const u = k / 32;
          const want = segmentAt(old, s, u);
          const got =
            s !== i
              ? segmentAt(now, s > i ? s + 1 : s, u)
              : u <= 0.5
                ? segmentAt(now, i, u * 2)
                : segmentAt(now, i + 1, u * 2 - 1);
          expect(got.x).toBeCloseTo(want.x, 6);
          expect(got.y).toBeCloseTo(want.y, 6);
        }
      }
    }
    const old = clip.animation![SHAPE];
    const bare = (track?: KeyTrack) => track?.keys.map((key) => ({ ...key, value: 0 }));
    if (old) expect(bare(after.animation![SHAPE])).toEqual(bare(old));
  });

  it.each([undefined, 20.5 * S])(
    "an insert keeps what else the call changed, at %s",
    async (at) => {
      const { shape } = doc().clips.qp!.masks!.m!;
      if (shape.kind !== "path") throw new Error("not a path");
      const line = at === undefined ? Object.values(shape.points) : pointsAt(doc().clips.qp!, at);
      const ids = ["p1", "p2", undefined, "p3", "p4"];
      const points = insertPoint(line, 1, 0.5).map((p, j) => ({ ...p, id: ids[j] }));
      points[4]!.x = 1234;
      const insertAt = { after: "p2", t: 0.5 };
      await ok(kernel.bus.run(setPoints, { clipId: "qp", maskId: "m", points, insertAt, at }));
      const drawn = [0, 0.5, 1, 1.5].map((t) => pointsAt(doc().clips.qp!, 20 * S + t * S)[4]!.x);
      expect(drawn).toEqual([1234, 1234, 1234, 1234]);
    },
  );

  it("moving a point past the end of a loop moves no other point", async () => {
    const input = { ownerId: "qs", path: SHAPE, before: "loop", after: "pingpong" } as const;
    await ok(kernel.bus.execute("keyframe.setLoop", input));
    const clip = doc().clips.qs!;
    const at = clip.start + 1.25 * S;
    const points = pointsAt(clip, at).map((p, i) => ({ ...p, id: `p${i + 1}` }));
    points[0]!.x += 10;
    await ok(kernel.bus.run(setPoints, { clipId: "qs", maskId: "m", points, at }));
    const after = doc().clips.qs!;
    expect(after.animation![SHAPE]!.keys.map(({ t }) => t)).toEqual([0, 0.75 * S, S]);
    expect(pointsAt(after, at)[0]!.x).toBe(points[0]!.x);
    for (const u of [0, 0.4, 0.9, 1.1, 1.25, 1.6, 1.99]) {
      const was = pointsAt(clip, clip.start + u * S);
      pointsAt(after, clip.start + u * S).forEach((p, i) => {
        if (i > 0) expect(p.x).toBeCloseTo(was[i]!.x, 3);
      });
    }
    // A point on its own keeps the same rhythm: its key goes inside its laps too.
    await ok(kernel.bus.run(animatePoint, { clipId: "qs", maskId: "m", pointId: "p2" }));
    const own = doc().clips.qs!;
    const later = clip.start + 1.5 * S;
    const moved = pointsAt(own, later).map((p, i) => ({ ...p, id: `p${i + 1}` }));
    moved[1]!.x += 10;
    await ok(kernel.bus.run(setPoints, { clipId: "qs", maskId: "m", points: moved, at: later }));
    const track = doc().clips.qs!.animation![`${SHAPE}.p2.x`]!;
    expect(track.keys.map(({ t }) => t)).toEqual([0, 0.5 * S, 0.75 * S, S]);
    expect(pointsAt(doc().clips.qs!, later)[1]!.x).toBe(moved[1]!.x);
  });

  it.each([
    ["per-point tracks", "q", 18],
    ["one shape track", "qs", 1],
    ["a point on its own", "qo", 7],
  ])("removing a point drops its keys: %s", async (_, id, tracks) => {
    const clip = doc().clips[id]!;
    const times = [0, S / 4, S / 2, S].map((t) => clip.start + t);
    const given = pointsAt(clip, clip.start).map((p, i) => ({ ...p, id: `p${i + 1}` }));
    const edit = (points: object[]) =>
      ok(kernel.bus.execute("mask.setPoints", { clipId: id, maskId: "m", points, at: clip.start }));
    await edit(given.slice(0, 3));
    const after = doc().clips[id]!;
    const shape = after.masks!.m!.shape;
    expect(shape.kind === "path" && shape.pointOrder).toEqual(["p1", "p2", "p3"]);
    expect(Object.keys(after.animation!)).toHaveLength(tracks);
    expect(JSON.stringify(after.animation)).not.toContain("p4");
    for (const t of times) expect(pointsAt(after, t)).toEqual(pointsAt(clip, t).slice(0, 3));
    // A point added without `insertAt` has no keys: it stays where it was put.
    const still = { x: 1, y: 2, inX: 3, inY: 4, outX: 5, outY: 6 };
    await edit([...given.slice(0, 3), still]);
    for (const t of times) {
      expect(pointsAt(doc().clips[id]!, t)).toEqual([...pointsAt(after, t), still]);
    }
    expect(Object.keys(doc().clips[id]!.animation!)).toHaveLength(tracks);
  });

  it("keying a changed point writes one key on one track", async () => {
    const before = doc();
    const at = before.clips.qs!.start + S / 2;
    const points = pointsAt(before.clips.qs!, at).map((p, i) => ({ ...p, id: `p${i + 1}` }));
    await ok(kernel.bus.run(setPoints, { clipId: "qs", maskId: "m", points, at }));
    expect(doc()).toBe(before);
    points[0]!.x += 10;
    await ok(kernel.bus.run(setPoints, { clipId: "qs", maskId: "m", points, at }));
    const after = doc().clips.qs!;
    expect(Object.keys(after.animation!)).toEqual([SHAPE]);
    expect(after.animation![SHAPE]!.keys.map(({ t }) => t)).toEqual([0, S / 2, S]);
    expect(pointsAt(after, at).map((p, i) => ({ ...p, id: `p${i + 1}` }))).toEqual(points);
    kernel.history.undo();
    expect(doc()).toEqual(before);
  });

  it("a point on its own keeps its keys and wins over the shape", async () => {
    const { start } = doc().clips.qo!;
    const at = start + S / 2;
    const points = pointsAt(doc().clips.qo!, at).map((p, i) => ({ ...p, id: `p${i + 1}` }));
    points[0]!.x += 10;
    points[1]!.x += 20;
    await ok(kernel.bus.run(setPoints, { clipId: "qo", maskId: "m", points, at }));
    const keyed = doc().clips.qo!;
    const count = (path: string) => keyed.animation![path]!.keys.length;
    expect([SHAPE, `${SHAPE}.p2.x`, `${SHAPE}.p2.y`].map(count)).toEqual([3, 3, 2]);
    expect(Object.keys(keyed.animation!)).toHaveLength(7);
    expect(pointsAt(keyed, at).map((p, i) => ({ ...p, id: `p${i + 1}` }))).toEqual(points);
    // Without its own keys the point is back on the shape's.
    await ok(kernel.bus.run(clearKeys, { ownerId: "qo", paths: [`${SHAPE}.p2.y`], at: start }));
    expect(pointsAt(doc().clips.qo!, start)[1]!.y).toBe(7);
    kernel.history.undo();
    // Both gone at once, in any order: the point's own value stays.
    const paths = Object.keys(keyed.animation!).reverse();
    await ok(kernel.bus.run(clearKeys, { ownerId: "qo", paths, at: start }));
    expect(doc().clips.qo!.animation).toBeUndefined();
    expect(pointsAt(doc().clips.qo!, start)).toEqual(pointsAt(keyed, start));
  });

  it("refuses a shape with a point missing or added", async () => {
    const before = doc();
    const { p4, ...three } = before.clips.qs!.animation![SHAPE]!.keys[0]!.value as Record<
      string,
      KeyValue
    >;
    const set = (value: KeyValue) =>
      kernel.bus.run(setKey, { ownerId: "qs", path: SHAPE, at: before.clips.qs!.start, value });
    for (const [value, named] of [
      [three, '"p4"'],
      [{ ...three, p4: p4!, p9: p4! }, '"p9"'],
      [{ ...three, p4: { x: 1, y: 2 } }, '"p4"'],
    ] as const) {
      const result = await set(value);
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.error.code).toBe("animation.invalid_value");
      expect(result.error.message).toContain(named);
    }
    expect(doc()).toBe(before);
  });

  it("a point goes on its own without moving anything", async () => {
    const input = { ownerId: "qs", path: SHAPE, before: "loop", after: "pingpong" } as const;
    await ok(kernel.bus.execute("keyframe.setLoop", input));
    const before = doc();
    const clip = before.clips.qs!;
    const { start } = clip;
    const times = [0, 0.3, 0.75, 1, 1.4, 1.9].map((u) => start + u * S);
    const animate = (clipId: string, pointId: string, at?: number) =>
      kernel.bus.run(animatePoint, { clipId, maskId: "m", pointId, at });
    const { paths } = await ok<{ paths: string[] }>(animate("qs", "p2"));
    expect(paths).toEqual(COORDS.map((c) => `${SHAPE}.p2.${c}`));
    for (const t of times) expect(pointsAt(doc().clips.qs!, t)).toEqual(pointsAt(clip, t));
    expect(await code(animate("qs", "p2"))).toBe("mask.invalid");
    expect(await code(animate("qs", "constructor"))).toBe("mask.invalid");

    const own = doc();
    await ok(kernel.bus.run(setKey, { ownerId: "qs", path: paths[0]!, at: start, value: 500 }));
    const was = pointsAt(clip, start);
    expect(pointsAt(doc().clips.qs!, start)).toEqual(
      was.map((p, i) => (i === 1 ? { ...p, x: 500 } : p)),
    );
    kernel.history.undo();
    expect(doc()).toEqual(own);
    kernel.history.undo();
    expect(doc()).toEqual(before);

    // Without a shape track it starts from one key, at the time given.
    expect(await code(animate("qp", "p1"))).toBe("mask.invalid");
    const at = doc().clips.qp!.start + S / 2;
    await ok(animate("qp", "p1", at));
    expect(doc().clips.qp!.animation![`${SHAPE}.p1.x`]!.keys).toMatchObject([{ t: S / 2 }]);
    expect(pointsAt(doc().clips.qp!, at)).toEqual(pointsAt(before.clips.qp!, at));

    // On a new mask, the Path diamond still keys the shape, not every point.
    const line = pointsAt(before.clips.qs!, before.clips.qs!.start);
    const added = await ok<{ maskIds: Record<string, string> }>(
      kernel.bus.run(addMask, { clipIds: ["a"], points: line }),
    );
    const maskId = added.maskIds.a!;
    const shape = doc().clips.a!.masks![maskId]!.shape;
    const order = shape.kind === "path" ? shape.pointOrder : [];
    const input2 = { clipId: "a", maskId, pointId: order[0]!, at: 0 };
    await ok(kernel.bus.run(animatePoint, input2));
    const diamond = diamondPaths(doc().clips.a!.animation, maskId, order);
    await ok(kernel.bus.run(setKeys, { ownerId: "a", paths: diamond, at: S }));
    expect(Object.keys(doc().clips.a!.animation!)).toHaveLength(7);
  });

  it("converting an animated ellipse gives one track", async () => {
    const clip = doc().clips.k!;
    await ok(kernel.bus.run(convertMask, { clipId: "k", maskId: "m1" }));
    const after = doc().clips.k!;
    expect(Object.keys(after.animation!)).toEqual(["masks.m1.feather", "masks.m1.shape.points"]);
    expect(after.animation!["masks.m1.shape.points"]!.keys.map(({ t }) => t)).toEqual([0, S]);
    for (const time of [0, 0.3 * S, 0.7 * S, S, 1.5 * S]) {
      const want = maskOutline(animatedClip(clip, time).masks!.m1!)!.flat();
      const got = maskOutline(animatedClip(after, time).masks!.m1!)!.flat();
      expect(got).toHaveLength(want.length);
      got.forEach((p, i) => {
        expect(p.x).toBeCloseTo(want[i]!.x, 6);
        expect(p.y).toBeCloseTo(want[i]!.y, 6);
      });
    }
  });

  it("refuses shape keys and position on an auto mask, and allows feather", async () => {
    const before = doc();
    for (const patch of [{ shape: { width: 5 } }, { x: 5 }, { rotation: 5 }]) {
      expect(await code(kernel.bus.run(updateMask, { clipId: "u", maskId: "m", patch }))).toBe(
        "mask.invalid",
      );
    }
    expect(doc()).toBe(before);
    await ok(kernel.bus.run(updateMask, { clipId: "u", maskId: "m", patch: { feather: 4 } }));
    expect(doc().clips.u!.masks!.m!.feather).toBe(4);
  });

  it("refuses prototype names as mask and point ids", async () => {
    const before = doc();
    for (const maskId of ["constructor", "__proto__", "toString"]) {
      expect(await code(kernel.bus.run(reorderMask, { clipId: "k", maskId, index: 0 }))).toBe(
        "mask.not_found",
      );
      expect(await code(kernel.bus.run(updateMask, { clipId: "k", maskId, patch: { x: 5 } }))).toBe(
        "mask.not_found",
      );
    }
    expect(
      await code(kernel.bus.run(reorderMask, { clipId: "constructor", maskId: "m1", index: 0 })),
    ).toBe("mask.clip_not_found");
    expect(doc()).toBe(before);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    const [p1, p2, p3] = pointsAt(doc().clips.q!, 6 * S);
    const points = [
      { ...p1!, id: "constructor" },
      { ...p2!, id: "p2" },
      { ...p3!, id: "p3" },
    ];
    expect(await code(kernel.bus.run(setPoints, { clipId: "q", maskId: "m", points }))).toBe(
      "mask.invalid",
    );
  });

  it("keying the last key away makes the value static", async () => {
    await ok(
      kernel.bus.run(removeKeys, {
        keys: [{ ownerId: "k", path: "masks.m1.feather", keyId: "k1" }],
      }),
    );
    const clip = doc().clips.k!;
    expect(clip.animation!["masks.m1.feather"]).toBeUndefined();
    expect(clip.masks!.m1!.feather).toBe(25);
  });
});
