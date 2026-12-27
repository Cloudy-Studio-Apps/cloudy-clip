import { beforeEach, describe, expect, it, vi } from "vitest";
import { createKernel, defineModule, defineModuleRef, type Kernel } from "@/core";
import { createFakeMediaModule } from "@/modules/media";
import {
  animatedClip,
  createProjectModule,
  IDENTITY_TRANSFORM,
  projectRef,
  seedProject,
  type Clip,
} from "@/modules/project";
import { addAutoMask, setAutoOptions, setAutoPrompt, trackAutoMask } from "./automask.commands";
import { toPath } from "./automask.path.commands";
import { automaskRef } from "./automask.ref";
import { automaskModule } from "./automask.module";
import type { AutoShape } from "./automask.types";

vi.mock("@tauri-apps/api/core", () => ({
  Channel: class {},
  invoke: () => Promise.resolve(undefined),
}));
vi.mock("@tauri-apps/api/event", () => ({ listen: () => Promise.resolve(() => undefined) }));

const S = 1_000_000;
/** One frame at the fixture's 30 fps, rounded as the frame grid is. */
const FRAME = 33_333;

const stub = (id: string, api: Record<string, unknown> = {}) =>
  defineModule({
    ref: defineModuleRef<Record<string, unknown>>(id),
    name: id,
    tier: "feature",
    commands: [],
    mcpTools: [],
    setup: () => ({ api }),
  });

const mediaClip = (
  id: string,
  trackId: string,
  mediaId: string,
  extra: Partial<Clip> = {},
): Clip => ({
  id,
  trackId,
  kind: "media",
  mediaId,
  // Plays file time 1 s..5 s at 2 s..6 s of the composition.
  start: 2 * S,
  sourceIn: S,
  duration: 4 * S,
  props: {},
  transform: { ...IDENTITY_TRANSFORM },
  ...extra,
});

const probes = {
  vid: {
    status: "ready" as const,
    duration: 12 * S,
    width: 1920,
    height: 1080,
    proxy: {
      state: "skipped" as const,
      meta: { width: 1920, height: 1080, fps: 30, duration: 12 * S },
    },
  },
  img: { status: "ready" as const, duration: 5 * S, width: 800, height: 600 },
  gif: {
    status: "ready" as const,
    duration: 2 * S,
    width: 100,
    height: 100,
    proxy: {
      state: "ready" as const,
      meta: { width: 100, height: 100, frames: 10, fps: 10, duration: 2 * S },
    },
  },
};

let kernel: Kernel;
const doc = () => kernel.modules.require(projectRef).store.getState();
const shapeOf = (maskId: string) => doc().clips.v!.masks![maskId]!.shape as AutoShape;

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

/** The frame is 1080x1920: the 16:9 picture fills its width, centered, so (540, 960) is its middle. */
const CENTER = { x: 540, y: 960, include: true };
const add = async (extra: Record<string, unknown> = {}) =>
  (
    await ok<{ maskId: string }>(
      kernel.bus.run(addAutoMask, { clipId: "v", at: 3 * S, points: [CENTER], ...extra }),
    )
  ).maskId;

beforeEach(async () => {
  kernel = await createKernel();
  const state = seedProject({
    media: {
      vid: { id: "vid", name: "v", path: "/v.mp4", kind: "video", size: 1 },
      img: { id: "img", name: "i", path: "/i.png", kind: "image", size: 1 },
      gif: { id: "gif", name: "g", path: "/g.gif", kind: "image", size: 1 },
    },
  });
  state.tracks.v1!.clipIds.push("v", "i", "g");
  state.tracks.a1!.clipIds.push("s");
  state.clips.v = mediaClip("v", "v1", "vid");
  state.clips.i = mediaClip("i", "v1", "img", { sourceIn: 0 });
  state.clips.g = mediaClip("g", "v1", "gif", { sourceIn: 0 });
  state.tracks.v1!.clipIds.push("r", "f");
  state.clips.r = mediaClip("r", "v1", "vid", {
    speed: { rate: 1, pitchCorrection: true, reversed: true },
  });
  state.clips.f = mediaClip("f", "v1", "vid", {
    speed: { rate: 2, pitchCorrection: true, reversed: false },
  });
  state.clips.s = mediaClip("s", "a1", "vid");
  await kernel.modules.loadAll([
    createProjectModule(state),
    createFakeMediaModule(probes),
    stub("mask"),
    stub("settings"),
    stub("transform"),
    stub("inspector"),
    stub("timeline"),
    stub("preview", { redraw: () => undefined }),
    automaskModule,
  ]);
});

describe("automask commands", () => {
  it("add creates an auto mask with source-time prompt and defaults", async () => {
    const id = await add();
    const mask = doc().clips.v!.masks![id]!;
    expect(doc().clips.v!.maskOrder).toEqual([id]);
    expect(mask).toMatchObject({
      name: "Auto 1",
      mode: "add",
      opacity: 1,
      feather: 0,
      expansion: 0,
    });
    expect(mask.shape).toEqual({
      kind: "auto",
      prompts: [{ at: 2 * S, points: [{ x: 0.5, y: 0.5, include: true }] }],
      range: null,
      quality: "faster",
      refine: { consistency: 30, cleanup: 20, edge: 0 },
    });
    const second = await add();
    expect(doc().clips.v!.masks![second]!.name).toBe("Auto 2");
  });

  it("add on a sound clip or an animated image is not_media", async () => {
    const run = (clipId: string) =>
      code(kernel.bus.run(addAutoMask, { clipId, at: 3 * S, points: [CENTER] }));
    expect(await run("s")).toBe("automask.not_media");
    expect(await run("g")).toBe("automask.not_media");
    expect(await run("nope")).toBe("automask.clip_not_found");
  });

  it("a click off the picture is off_picture", async () => {
    const before = doc();
    const off = { x: 540, y: 100, include: true };
    expect(await code(kernel.bus.run(addAutoMask, { clipId: "v", at: 3 * S, points: [off] }))).toBe(
      "automask.off_picture",
    );
    expect(doc()).toBe(before);
  });

  it("setPrompt replaces, inserts in order, and an empty one removes the frame; the last can't go", async () => {
    const id = await add();
    const set = (at: number, points = [CENTER]) =>
      kernel.bus.run(setAutoPrompt, { clipId: "v", maskId: id, at, points });
    await ok(set(3 * S, [{ ...CENTER, include: false }]));
    expect(shapeOf(id).prompts).toHaveLength(1);
    expect(shapeOf(id).prompts[0]!.points[0]!.include).toBe(false);
    await ok(set(2 * S));
    await ok(set(5 * S));
    expect(shapeOf(id).prompts.map((p) => p.at)).toEqual([S, 2 * S, 4 * S]);
    await ok(set(3 * S, []));
    expect(shapeOf(id).prompts.map((p) => p.at)).toEqual([S, 4 * S]);
    await ok(set(2 * S, []));
    expect(await code(set(5 * S, []))).toBe("automask.last_prompt");
    // Nothing to remove there, and two times on one frame are one prompt.
    expect(await code(set(3 * S, []))).toBe("automask.invalid");
    await ok(set(3 * S + 5_000));
    await ok(set(3 * S + 10_000, [{ ...CENTER, include: false }]));
    expect(shapeOf(id).prompts.map((p) => p.at)).toEqual([2 * S, 4 * S]);
  });

  it("setPrompt add appends to the stored clicks and keeps an edge point exact", async () => {
    const id = await add();
    const at = 3 * S;
    const press = (x: number, include: boolean) =>
      kernel.bus.run(setAutoPrompt, {
        clipId: "v",
        maskId: id,
        at,
        add: { point: { x, y: 960, include } },
      });
    // The picture's left edge is stored as exactly 0, and later presses keep it.
    await ok(press(0, true));
    await ok(press(540, false));
    const points = shapeOf(id).prompts[0]!.points;
    expect(points).toHaveLength(3);
    expect(points[1]!.x).toBe(0);
    expect(points[2]!.include).toBe(false);
  });

  it("track on a still is not_still", async () => {
    const id = (
      await ok<{ maskId: string }>(
        kernel.bus.run(addAutoMask, { clipId: "i", at: 3 * S, points: [CENTER] }),
      )
    ).maskId;
    expect(await code(kernel.bus.run(trackAutoMask, { clipId: "i", maskId: id }))).toBe(
      "automask.not_still",
    );
  });

  it("track widens and never shrinks", async () => {
    const id = await add();
    const track = (from?: number, to?: number) =>
      ok(kernel.bus.run(trackAutoMask, { clipId: "v", maskId: id, from, to }));
    await track(undefined, 4 * S);
    expect(shapeOf(id).range).toEqual({ from: 2 * S, to: 4 * S });
    await track(S + 500_000, undefined);
    expect(shapeOf(id).range).toEqual({ from: S + 500_000, to: 4 * S });
    await track(3 * S, 3 * S);
    expect(shapeOf(id).range).toEqual({ from: S + 500_000, to: 4 * S });
    // Past the played part of the file, it stops at the clip's last frame.
    await track(undefined, 11 * S);
    expect(shapeOf(id).range).toEqual({ from: S + 500_000, to: 5 * S - FRAME });
    await track();
    expect(shapeOf(id).range).toEqual({ from: S, to: 5 * S - FRAME });
  });

  it("track with every click outside the played part is invalid", async () => {
    const id = await add(); // clicked at file 2 s
    kernel.modules.require(projectRef).store.api.setState((s) => ({
      ...s,
      clips: { ...s.clips, v: { ...s.clips.v!, sourceIn: 3 * S, duration: 2 * S } },
    }));
    expect(await code(kernel.bus.run(trackAutoMask, { clipId: "v", maskId: id }))).toBe(
      "automask.invalid",
    );
    expect(shapeOf(id).range).toBeNull();
  });

  it("a reversed or sped clip is tracked inside the part of the file it plays", async () => {
    // Reversed still plays file 1 s..5 s; at 2x, the same 4 s of the clip play file 1 s..9 s.
    const track = async (clipId: string, to?: number) => {
      const { maskId } = await ok<{ maskId: string }>(
        kernel.bus.run(addAutoMask, { clipId, at: 3 * S, points: [CENTER] }),
      );
      await ok(kernel.bus.run(trackAutoMask, { clipId, maskId, to }));
      return (doc().clips[clipId]!.masks![maskId]!.shape as AutoShape).range;
    };
    expect(await track("r")).toEqual({ from: S, to: 5 * S - FRAME });
    expect((await track("f", 20 * S))!.to).toBe(9 * S - FRAME);
  });

  it("setOptions refuses refine outside 0..100", async () => {
    const id = await add();
    const run = (refine: { edge: number }) =>
      kernel.bus.run(setAutoOptions, { clipId: "v", maskId: id, refine });
    expect(await code(run({ edge: 101 }))).toBe("automask.invalid");
    await ok(
      kernel.bus.run(setAutoOptions, {
        clipId: "v",
        maskId: id,
        quality: "better",
        refine: { edge: 50 },
      }),
    );
    expect(shapeOf(id)).toMatchObject({
      quality: "better",
      refine: { consistency: 30, cleanup: 20, edge: 50 },
    });
  });

  it("each command is one undo step", async () => {
    const empty = doc();
    const id = await add();
    const added = doc();
    await ok(
      kernel.bus.run(setAutoPrompt, { clipId: "v", maskId: id, at: 4 * S, points: [CENTER] }),
    );
    const prompted = doc();
    await ok(kernel.bus.run(setAutoOptions, { clipId: "v", maskId: id, quality: "better" }));
    const optioned = doc();
    await ok(kernel.bus.run(trackAutoMask, { clipId: "v", maskId: id }));
    expect(doc()).not.toEqual(optioned);
    for (const expected of [optioned, prompted, added, empty]) {
      kernel.history.undo();
      expect(doc()).toEqual(expected);
    }
  });

  describe("toPath", () => {
    // A square (0..1 of the 16:9 picture) at file 1 s, and the same one 100 output px to the right at 2 s.
    const square = (left: number): [number, number][] => [
      [left, 0.4],
      [left + 0.2, 0.4],
      [left + 0.2, 0.6],
      [left, 0.6],
    ];
    const outlines = [
      { atUs: S, points: square(0.4), pieces: 1, holes: 0 },
      { atUs: 2 * S, points: square(0.4 + 100 / 1080), pieces: 1, holes: 0 },
    ];
    const track = async () => {
      const maskId = await add();
      const api = kernel.modules.require(automaskRef);
      vi.spyOn(api.service, "outlines").mockResolvedValue(outlines);
      return { maskId, api };
    };

    it("replaces the auto mask with a keyed path in one undo step", async () => {
      const { maskId, api } = await track();
      api.status.setState({
        masks: {
          [`v/${maskId}`]: {
            state: "ready",
            progress: 1,
            problems: [],
            scores: [],
            lastMatte: { name: "automask-m.mp4", from: S, to: 2 * S, still: false, prompts: [] },
          },
        },
      });
      const before = doc();
      const done = await ok<{ maskId: string }>(
        kernel.bus.run(toPath, { clipId: "v", maskId, points: 24 }),
      );
      expect(done.maskId).toBe(maskId);
      const clip = doc().clips.v!;
      const mask = clip.masks![maskId]!;
      expect(clip.maskOrder).toEqual([maskId]);
      expect(mask).toMatchObject({ name: "Path 1", mode: "add", opacity: 1 });
      expect(mask.shape.kind).toBe("path");
      if (mask.shape.kind !== "path") return;
      expect(mask.shape.pointOrder).toHaveLength(24);
      // One track of whole shapes. Content times: the clip plays from file 1 s, so file 1 s and
      // 2 s are 0 and 1 s, at 2 s and 3 s of the timeline.
      expect(Object.keys(clip.animation!)).toEqual([`masks.${maskId}.shape.points`]);
      expect(clip.animation![`masks.${maskId}.shape.points`]!.keys.map((k) => k.t)).toEqual([0, S]);
      const drawn = (t: number) => {
        const shape = animatedClip(clip, t).masks![maskId]!.shape;
        return shape.kind === "path" ? shape.pointOrder.map((id) => shape.points[id]!) : [];
      };
      const [from, half, to] = [2 * S, 2.5 * S, 3 * S].map(drawn);
      expect(to).toHaveLength(24);
      from!.forEach((p, i) => {
        expect(to![i]!.x - p.x).toBeCloseTo(100, 0);
        expect(half![i]!.x - p.x).toBeCloseTo(50, 0);
        expect(to![i]!.y).toBeCloseTo(p.y, 0);
      });
      kernel.history.undo();
      expect(doc()).toEqual(before);
    });

    it("before tracking, or changed since, is not_tracked", async () => {
      const { maskId, api } = await track();
      const before = doc();
      expect(await code(kernel.bus.run(toPath, { clipId: "v", maskId }))).toBe(
        "automask.not_tracked",
      );
      api.status.setState({
        masks: {
          [`v/${maskId}`]: {
            state: "changed",
            progress: 0,
            problems: [],
            scores: [],
            lastMatte: { name: "automask-m.mp4", from: S, to: 2 * S, still: false, prompts: [] },
          },
        },
      });
      expect(await code(kernel.bus.run(toPath, { clipId: "v", maskId }))).toBe(
        "automask.not_tracked",
      );
      expect(doc()).toBe(before);
    });
  });
});
