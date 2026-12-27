import { beforeEach, describe, expect, it } from "vitest";
import { createKernel, defineModule, defineModuleRef, type Kernel } from "@/core";
import { animationModule, animationRef, keyOwners } from "@/modules/animation";
import { elementModule } from "@/modules/element";
import { junctionModule } from "@/modules/junction";
import {
  keyframeModule,
  keyframeRef,
  moveKeys,
  removeKeys,
  setKey,
  setKeyValues,
  writeKeySpan,
} from "@/modules/keyframe";
import { createFakeMediaModule } from "@/modules/media";
import { createFakeFontsModule } from "@/modules/fonts";
import { previewModule } from "@/modules/preview";
import {
  compositionMixOf,
  createProjectModule,
  projectRef,
  seedProject,
  trackValue,
} from "@/modules/project";
import { addClip, moveClip, removeTrack, timelineModule } from "@/modules/timeline";
import { passSpans, returnToLine } from "./logic/automation";
import { lineRef, masterLines, trackLines } from "./sound.lines";
import { setTrackMix, switchMix } from "./sound.mix.commands";

const S = 1_000_000;
/** Stands in for the inspector, which keyframe needs only for its panel. */
const inspector = defineModule({
  ref: defineModuleRef<Record<string, never>>("inspector"),
  name: "inspector",
  tier: "feature",
  commands: [],
  mcpTools: [],
  setup: () => ({ api: {} }),
});

// The sound module needs the whole app to set up; these tests need only its owners of keys.
const lines = defineModule({
  ref: defineModuleRef<Record<string, never>>("sound-lines"),
  name: "Sound lines",
  tier: "feature",
  requires: ["animation"],
  commands: [],
  mcpTools: [],
  setup({ contribute }) {
    contribute(keyOwners, trackLines, masterLines);
    return { api: {} };
  },
});

/** The volume line of the seed's audio track, and of its composition's master. */
const A1 = lineRef("a1", "c1");
const MASTER = lineRef("master", "c1");
let kernel: Kernel;
const state = () => kernel.modules.require(projectRef).store.getState();
const run = (command: Parameters<Kernel["bus"]["run"]>[0], input: unknown) =>
  kernel.bus.run(command, input as never);
const line = () => state().tracks.a1!.mix?.volumeLine;
const keys = () => (line()?.keys ?? []).map((key) => [key.t, key.value]);

async function ok(command: Parameters<Kernel["bus"]["run"]>[0], input: unknown) {
  const result = await run(command, input);
  if (!result.ok) throw new Error(result.error.code);
  return result.value;
}

beforeEach(async () => {
  kernel = await createKernel();
  const project = seedProject();
  project.media.ma = { id: "ma", name: "a.mp3", path: "/a.mp3", kind: "audio", size: 1 };
  project.mediaOrder = ["ma"];
  await kernel.modules.loadAll([
    createProjectModule(project),
    animationModule,
    elementModule,
    junctionModule,
    createFakeMediaModule({ ma: { status: "ready", duration: 60 * S } }),
    createFakeFontsModule(),
    previewModule,
    timelineModule,
    inspector,
    keyframeModule,
    lines,
  ]);
});

describe("track volume line", () => {
  it("is a number track in range that holds before the first key and after the last", async () => {
    await ok(setKey, { ...A1, at: 2 * S, value: -6 });
    await ok(setKey, { ...A1, at: 4 * S, value: -18 });
    const track = line()!;
    expect(track).toMatchObject({ blend: "number", min: -60, max: 12 });
    expect(trackValue(track, 0)).toBe(-6);
    expect(trackValue(track, 3 * S)).toBe(-12);
    expect(trackValue(track, 9 * S)).toBe(-18);
  });

  it("refuses a value out of range, a video track and a missing one", async () => {
    const invalid = { ok: false, error: { code: "animation.invalid_value" } };
    const notFound = { ok: false, error: { code: "animation.owner_not_found" } };
    expect(await run(setKey, { ...A1, at: 0, value: 13 })).toMatchObject(invalid);
    expect(line()).toBeUndefined();
    for (const ownerId of ["v1", "nope", "constructor", "master"]) {
      expect(await run(setKey, { ...A1, ownerId, at: 0, value: 0 })).toMatchObject(notFound);
    }
    await ok(setKey, { ...A1, at: 0, value: 0 });
    const key = { ...A1, keyId: line()!.keys[0]!.id };
    expect(await run(setKeyValues, { keys: [{ ...key, value: 20 }] })).toMatchObject(invalid);
    expect(keys()).toEqual([[0, 0]]);
  });

  it("moves keys in time and level, and drops the line with its last key", async () => {
    await ok(setKey, { ...A1, at: S, value: -6 });
    await ok(setKey, { ...A1, at: 3 * S, value: -12 });
    const [first, second] = line()!.keys.map((key) => ({ ...A1, keyId: key.id }));
    await ok(moveKeys, { keys: [{ ...first, value: -3 }], delta: S });
    expect(keys()).toEqual([
      [2 * S, -3],
      [3 * S, -12],
    ]);
    await ok(removeKeys, { keys: [first] });
    await ok(removeKeys, { keys: [second] });
    expect(state().tracks.a1!.mix).toBeUndefined();
    kernel.history.undo();
    expect(keys()).toEqual([[3 * S, -12]]);
  });

  it("stays put when a clip moves, and rides along with the mix", async () => {
    const { clips } = (await ok(addClip, { mediaId: "ma" })) as { clips: { id: string }[] };
    await ok(setKey, { ...A1, at: S, value: -6 });
    await ok(setTrackMix, { trackId: "a1", volumeDb: -3 });
    const before = structuredClone(line());
    await ok(moveClip, { clipId: clips[0]!.id, start: 5 * S });
    expect(line()).toEqual(before);
    await ok(setTrackMix, { trackId: "a1", volumeDb: 0 });
    expect(line()).toEqual(before);
  });

  it("forgets a selected point when its creation is undone or its track deleted", async () => {
    const { view } = kernel.modules.require(keyframeRef);
    const select = async () => {
      const { key: keyId } = (await ok(setKey, { ...A1, at: S, value: -6 })) as { key: string };
      view.setState({ selection: [{ ...A1, keyId }] });
    };
    await select();
    kernel.history.undo();
    expect(view.getState().selection).toEqual([]);
    await select();
    await ok(removeTrack, { trackId: "a1" });
    expect(view.getState().selection).toEqual([]);
  });
});

describe("volume lines as owners of keys", () => {
  it("lists volume lines among a composition's animated owners", async () => {
    const animated = () =>
      kernel.modules
        .require(animationRef)
        .animated(state(), "c1")
        .map(({ id, kind, label }) => [id, kind, label]);
    expect(animated()).toEqual([]);
    await ok(setKey, { ...MASTER, at: S, value: -6 });
    await ok(setKey, { ...A1, at: S, value: -6 });
    expect(animated()).toEqual([
      ["a1", "sound.track", state().tracks.a1!.name],
      ["c1", "sound.master", "Master"],
    ]);
  });
});

describe("master volume line", () => {
  it("is written on the composition's master, and swaps with the mix", async () => {
    await ok(setKey, { ...MASTER, at: S, value: -6 });
    await ok(writeKeySpan, {
      ...MASTER,
      spans: [{ from: 2 * S, to: 3 * S, points: [{ at: 2 * S, value: -12 }] }],
    });
    const master = () => compositionMixOf(state().compositions.c1!).master;
    expect(master().volumeLine?.keys.map((key) => [key.t, key.value])).toEqual([
      [S, -6],
      [2 * S - 1, -6],
      [2 * S, -12],
      [3 * S + 1, -6],
    ]);
    expect(line()).toBeUndefined();
    await ok(switchMix, { to: "b" });
    await ok(removeKeys, {
      keys: master().volumeLine!.keys.map((key) => ({ ...MASTER, keyId: key.id })),
    });
    expect(state().compositions.c1!.mix?.master.volumeLine).toBeUndefined();
    await ok(switchMix, { to: "a" });
    expect(master().volumeLine?.keys).toHaveLength(4);
  });
});

describe("writing a stroke or a fader pass", () => {
  /** The line's level at each time, to compare before and after a write. */
  const levels = (times: number[]) => times.map((t) => Number(trackValue(line()!, t)));

  it("replaces only the keys of its span, the line outside it playing as before", async () => {
    for (const [at, value] of [
      [S, -6],
      [3 * S, -9],
      [4 * S, -12],
      [8 * S, -20],
    ] as const) {
      await ok(setKey, { ...A1, at, value });
    }
    const outside = [0, S, 1.5 * S, 2 * S - 1, 5 * S + 1, 6 * S, 7 * S, 9 * S];
    const before = levels(outside);
    const points = [
      { at: 2 * S, value: 0 },
      { at: 5 * S, value: -2 },
    ];
    await ok(writeKeySpan, { ...A1, spans: [{ from: 2 * S, to: 5 * S, points }] });
    expect(levels([2 * S, 5 * S])).toEqual([0, -2]);
    levels(outside).forEach((db, i) => expect(db).toBeCloseTo(before[i]!, 6));
    expect(keys().map(([t]) => t)).toEqual([S, 2 * S - 1, 2 * S, 5 * S, 5 * S + 1, 8 * S]);
    kernel.history.undo();
    expect(keys()).toHaveLength(4);
    expect(keys()[1]).toEqual([3 * S, -9]);
  });

  it("writes a looped Latch pass once, each lap on the line it began with", async () => {
    await ok(setKey, { ...A1, at: 0, value: -6 });
    // Two laps of a 0-4 s loop with the fader 4 dB under the track's volume.
    const lap = () => [0, S, 2 * S, 3 * S, 4 * S].map((at) => ({ at, value: -10 }));
    await ok(writeKeySpan, { ...A1, spans: passSpans([lap(), lap()]) });
    expect(levels([0, 2 * S, 4 * S])).toEqual([-10, -10, -10]);
    expect(levels([4 * S + 1, 6 * S])).toEqual([-6, -6]);
    kernel.history.undo();
    expect(keys()).toEqual([[0, -6]]);
  });

  it("leaves the stretches a pass skipped over as they were, in one step", async () => {
    await ok(setKey, { ...A1, at: 4 * S, value: -8 });
    await ok(setKey, { ...A1, at: 6 * S, value: -20, ease: { kind: "hold" } });
    const skipped = line()!.keys.find((key) => key.t === 6 * S);
    // A lap from 0 to 2 s, a seek ahead, a lap from 8 to 10 s.
    const outside = [2 * S + 1, 3 * S, 4 * S, 5 * S, 6 * S, 7 * S, 8 * S - 1, 10 * S + 1, 12 * S];
    const before = levels(outside);
    const laps = [
      [0, S, 2 * S].map((at) => ({ at, value: -3 })),
      [8 * S, 9 * S, 10 * S].map((at) => ({ at, value: -3 })),
    ];
    await ok(writeKeySpan, { ...A1, spans: passSpans(laps) });
    expect(line()!.keys.find((key) => key.t === 6 * S)).toEqual(skipped);
    levels(outside).forEach((db, i) => expect(db).toBeCloseTo(before[i]!, 6));
    expect(levels([0, S, 2 * S, 8 * S, 10 * S])).toEqual([-3, -3, -3, -3, -3]);
    kernel.history.undo();
    expect(keys()).toEqual([
      [4 * S, -8],
      [6 * S, -20],
    ]);
  });

  it("sends two Touch holds of one play as one step, the line between them as it was", async () => {
    await ok(setKey, { ...A1, at: 0, value: -6 });
    // Held 1-2 s at -2 dB, let go (back on the line), held again 5-6 s at -12 dB.
    const hold = (from: number, value: number) => [
      { at: from, value: -6 },
      { at: from + S / 2, value },
      { at: from + S, value },
      ...returnToLine(line(), from + S + 1),
    ];
    await ok(writeKeySpan, { ...A1, spans: passSpans([hold(S, -2), hold(5 * S, -12)]) });
    expect(levels([S + S / 2, 2 * S, 5 * S + S / 2, 6 * S])).toEqual([-2, -2, -12, -12]);
    expect(levels([0, 3 * S, 4 * S, 7 * S])).toEqual([-6, -6, -6, -6]);
    kernel.history.undo();
    expect(keys()).toEqual([[0, -6]]);
  });

  it("leaves the line after a Touch release unchanged", async () => {
    await ok(setKey, { ...A1, at: 6 * S, value: -10 });
    const points = [
      { at: S, value: -4 },
      { at: 3 * S, value: -4 },
    ];
    await ok(writeKeySpan, { ...A1, spans: [{ from: S, to: 3 * S, points }] });
    expect(levels([S, 3 * S])).toEqual([-4, -4]);
    expect(levels([0, S - 1, 3 * S + 1, 4 * S, 6 * S, 7 * S])).toEqual([
      -10, -10, -10, -10, -10, -10,
    ]);
  });

  it("refuses points outside the span or out of range, changing nothing", async () => {
    await ok(setKey, { ...A1, at: S, value: -6 });
    const write = (at: number, value: number) =>
      run(writeKeySpan, { ...A1, spans: [{ from: 2 * S, to: 3 * S, points: [{ at, value }] }] });
    expect(await write(4 * S, 0)).toMatchObject({
      ok: false,
      error: { code: "keyframe.invalid_span" },
    });
    expect(await write(2 * S, 40)).toMatchObject({
      ok: false,
      error: { code: "animation.invalid_value" },
    });
    expect(keys()).toEqual([[S, -6]]);
  });
});
