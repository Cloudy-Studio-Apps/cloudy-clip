import { Film } from "lucide-react";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { createStore } from "zustand/vanilla";
import {
  createKernel,
  defineCommand,
  defineModule,
  defineModuleRef,
  type CommandDefinition,
  type Kernel,
} from "@/core";
import { animationModule } from "@/modules/animation";
import {
  defineElement,
  defineSharedGroup,
  elementModule,
  elements,
  prop,
  sharedGroups,
} from "@/modules/element";
import { junctionModule } from "@/modules/junction";
import { createFakeMediaModule } from "@/modules/media";
import {
  clipTransform,
  createProjectModule,
  easeProgress,
  followedClip,
  frameDuration,
  IDENTITY_TRANSFORM,
  KEY_PATHS,
  keyEase,
  projectConfig,
  projectRef,
  seedProject,
  type Clip,
  type KeyEase,
  type Keyframe,
  type PathPoint,
  type ProjectState,
} from "@/modules/project";
import { freezeFrame } from "@/modules/speed";
import { splitAt } from "@/modules/timeline";
import { followersOf } from "./logic/followers";
import { outOfPlace } from "./logic/spacing";
import { ARRIVES, choicesOf, LEAVES, tripEase, tripOf } from "./logic/trip";
import { createPath, removePaths } from "./path.commands";
import { pathConfig } from "./path.config";
import { attachPath, detachPath } from "./path.follow.commands";
import { pathModule } from "./path.module";
import { markPath, unmarkPath } from "./path.mark.commands";
import { retimePath, setTrip, spacePath } from "./path.trip.commands";

const S = 1_000_000;

const picture = defineElement({
  kind: "test.picture",
  name: "Picture",
  source: "none",
  tracks: ["video"],
  supports: { transform: true, follow: true },
  properties: { content: prop.string() },
  defaults: () => ({ content: "" }),
  display: () => ({ icon: Film, color: "clip-video", label: "Picture", body: "none" }),
});

const transform = defineSharedGroup({
  id: "transform",
  key: "transform",
  label: "Transform",
  order: 900,
  properties: { x: prop.number(), y: prop.number(), rotation: prop.number() },
  defaults: () => ({ ...IDENTITY_TRANSFORM }),
});

/** Changes the document by hand, as another module's command would. */
const edit = defineCommand({
  id: "path-test-fixtures.edit",
  label: "Edit",
  description: "",
  undoable: true,
  input: z.custom<(draft: ProjectState) => void>(),
  run: (ctx, change) => ctx.mutate(ctx.require(projectRef).store, change),
});

const fixtures = defineModule({
  ref: defineModuleRef<Record<string, never>>("path-test-fixtures"),
  name: "fixtures",
  tier: "feature",
  requires: ["element"],
  commands: [edit as unknown as CommandDefinition],
  mcpTools: [],
  setup({ contribute }) {
    contribute(elements, picture);
    contribute(sharedGroups, transform);
    return { api: {} };
  },
});

/** Stands in for a module the path module needs only for its UI. */
const stub = (id: string, commands: CommandDefinition[] = [], api: object = {}) =>
  defineModule({
    ref: defineModuleRef<object>(id),
    name: id,
    tier: "feature",
    commands,
    mcpTools: [],
    setup: () => ({ api }),
  });

const corner = (x: number, y: number): PathPoint => ({ x, y, inX: 0, inY: 0, outX: 0, outY: 0 });
const LINE = [corner(0, 0), corner(300, 0)];

const pictureClip = (id: string, trackId = "v1"): Clip => ({
  id,
  trackId,
  kind: "test.picture",
  start: 0,
  sourceIn: 0,
  duration: 2 * S,
  props: {},
  transform: { ...IDENTITY_TRANSFORM, x: 40, y: 20 },
});

let kernel: Kernel;
const doc = () => kernel.modules.require(projectRef).store.getState();

async function ok<T>(
  promise: Promise<{ ok: true; value: unknown } | { ok: false; error: { code: string } }>,
) {
  const result = await promise;
  if (!result.ok) throw new Error(`command failed: ${result.error.code}`);
  return result.value as T;
}

async function code(
  promise: Promise<{ ok: true; value: unknown } | { ok: false; error: { code: string } }>,
) {
  const result = await promise;
  if (result.ok) throw new Error("expected a failure");
  return result.error.code;
}

const trackOf = (id: string) => doc().clips[id]!.animation![KEY_PATHS.progress]!;
const keysOf = (id: string) => trackOf(id).keys;
const followers = (pathId: string) => followersOf(doc(), pathId);
const lastFrame = 2 * S - frameDuration(projectConfig.format);

const editProgress = (id: string, change: (keys: Keyframe[]) => void) =>
  ok(
    kernel.bus.run(edit, (draft: ProjectState) =>
      change(draft.clips[id]!.animation![KEY_PATHS.progress]!.keys),
    ),
  );

/** A path with these clips on it, the first with its trip from 0 to 1 s. */
async function pathWith(...clipIds: string[]): Promise<string> {
  const pathId = await newPath();
  await ok(kernel.bus.run(attachPath, { clipIds: clipIds.slice(0, 1), pathId }));
  await editProgress(clipIds[0]!, (keys) => void (keys[1]!.t = S));
  if (clipIds.length > 1) {
    await ok(kernel.bus.run(attachPath, { clipIds: clipIds.slice(1), pathId }));
  }
  return pathId;
}

const newPath = async (compositionId = "c1") =>
  (await ok<{ pathId: string }>(kernel.bus.run(createPath, { compositionId, points: LINE })))
    .pathId;

beforeEach(async () => {
  kernel = await createKernel();
  const state = seedProject();
  state.clips.a = pictureClip("a");
  state.clips.b = { ...pictureClip("b"), start: 2 * S };
  state.clips.above = pictureClip("above", "v2");
  state.tracks.v1!.clipIds.push("a", "b");
  state.tracks.v2 = { ...state.tracks.v1!, id: "v2", name: "Video 2", clipIds: ["above"] };
  state.compositions.c1!.trackOrder.unshift("v2");
  state.compositions.c2 = { ...state.compositions.c1!, id: "c2", name: "Other", trackOrder: [] };
  state.compositionOrder.push("c2");
  await kernel.modules.loadAll([
    createProjectModule(state),
    animationModule,
    elementModule,
    createFakeMediaModule({}),
    stub("preview"),
    stub("inspector"),
    junctionModule,
    stub("timeline", [splitAt as CommandDefinition], {
      view: createStore(() => ({ selection: [] })),
    }),
    stub("speed", [freezeFrame as CommandDefinition]),
    stub("keyframe"),
    stub("transform"),
    fixtures,
    pathModule,
  ]);
});

describe("path.attach", () => {
  it("attach keys progress at the clip's ends and zeroes the position", async () => {
    const pathId = await newPath();
    await ok(kernel.bus.run(attachPath, { clipIds: ["a"], pathId }));
    const clip = doc().clips.a!;
    expect(clip.follow?.pathId).toBe(pathId);
    expect(clipTransform(clip)).toMatchObject({ x: 0, y: 0 });
    const keys = clip.animation!["follow.progress"]!.keys;
    expect(keys.map((k) => k.value)).toEqual([0, 1]);
    expect(keys[0]!.t).toBe(0);
  });

  it("attach keeps existing progress keys", async () => {
    const pathId = await newPath();
    await ok(kernel.bus.run(attachPath, { clipIds: ["a"], pathId }));
    const keys = doc().clips.a!.animation!["follow.progress"]!.keys;
    const other = await newPath();
    await ok(kernel.bus.run(attachPath, { clipIds: ["a"], pathId: other }));
    expect(doc().clips.a!.follow?.pathId).toBe(other);
    expect(doc().clips.a!.animation!["follow.progress"]!.keys).toEqual(keys);
  });

  it("attach to another composition's path fails and changes nothing", async () => {
    const pathId = await newPath("c2");
    const before = doc();
    expect(await code(kernel.bus.run(attachPath, { clipIds: ["a"], pathId }))).toBe(
      "path.other_composition",
    );
    expect(doc()).toBe(before);
  });
});

describe("path.remove", () => {
  it("remove bakes followers in one step", async () => {
    const pathId = await newPath();
    await ok(kernel.bus.run(attachPath, { clipIds: ["a"], pathId }));
    const at = S;
    const placed = clipTransform(followedClip(doc().clips.a!, at, doc().paths));
    const attached = doc();
    await ok(kernel.bus.run(removePaths, { pathIds: [pathId], at }));
    const baked = doc().clips.a!;
    expect(baked.follow).toBeUndefined();
    expect(clipTransform(followedClip(baked, at, doc().paths)).x).toBeCloseTo(placed.x);
    expect(doc().paths).toBeUndefined();
    kernel.history.undo();
    expect(doc()).toEqual(attached);
  });
});

describe("path.create", () => {
  it("create with attach is one undo step", async () => {
    await ok(kernel.bus.run(createPath, { points: LINE, attach: ["a", "b"] }));
    expect(doc().clips.b!.follow?.pathId).toBeTruthy();
    kernel.history.undo();
    expect(doc().paths).toBeUndefined();
    expect(doc().clips.a!.follow).toBeUndefined();
    expect(doc().clips.b!.follow).toBeUndefined();
  });
});

describe("trips", () => {
  it("a new trip fills its clip and reads back as soft", async () => {
    const pathId = await newPath();
    await ok(kernel.bus.run(attachPath, { clipIds: ["a"], pathId }));
    expect(followers(pathId)).toMatchObject([{ leaves: 0, arrives: lastFrame }]);
    expect(tripOf(trackOf("a"), 1)).toEqual({ leave: "soft", arrive: "soft" });
  });

  it("every choice reads back, and ends at the end of the path", async () => {
    await pathWith("a");
    for (const laps of [1, pathConfig.laps.first, projectConfig.path.maxLaps]) {
      for (const { id: leave } of LEAVES) {
        for (const { id: arrive } of ARRIVES) {
          const ease = tripEase(leave, arrive, laps);
          expect(keyEase.safeParse(ease).success).toBe(true);
          expect(easeProgress(ease, 1)).toBe(1);
          const [first, last] = keysOf("a");
          const track = { ...trackOf("a"), keys: [{ ...first!, ease }, last!] };
          expect(tripOf(track, laps)).toEqual({ leave, arrive });
        }
      }
    }
  });

  it("a clip joining a path leaves a delay after the last, for as long", async () => {
    const pathId = await pathWith("a");
    const before = doc();
    await ok(kernel.bus.run(attachPath, { clipIds: ["above"], pathId }));
    const { first } = pathConfig.delay;
    expect(followers(pathId)).toMatchObject([
      { leaves: 0, arrives: S },
      { leaves: first, arrives: first + S },
    ]);
    kernel.history.undo();
    expect(doc()).toEqual(before);
  });

  it("a clip without room stays inside itself", async () => {
    const pathId = await pathWith("a", "above");
    const { short } = await ok<{ short: string[] }>(
      kernel.bus.run(spacePath, { pathId, delay: 5 * S }),
    );
    expect(short).toEqual(["above"]);
    const second = followers(pathId)[1]!;
    expect(second.leaves).toBeGreaterThanOrEqual(0);
    expect(second.arrives).toBeLessThanOrEqual(lastFrame);
    const [first, last] = keysOf("above");
    expect(last!.t).toBeGreaterThan(first!.t);
    // With room again it lasts as long as the first.
    await ok(kernel.bus.run(spacePath, { pathId, delay: 0 }));
    expect(followers(pathId)[1]).toMatchObject({ leaves: 0, arrives: S });
    // One joining behind a trip cut again lasts as long as the first too.
    await ok(kernel.bus.run(spacePath, { pathId, delay: (6 * S) / 5 }));
    await ok(kernel.bus.run(attachPath, { clipIds: ["b"], pathId }));
    expect(followers(pathId)[2]).toMatchObject({ leaves: (12 * S) / 5, arrives: (17 * S) / 5 });
  });

  it("the same delay twice changes nothing", async () => {
    const lengths = { A: 10 * S, B: 10 * S, C: S, D: 10 * S };
    const clipIds = Object.keys(lengths);
    await ok(
      kernel.bus.run(edit, (draft: ProjectState) => {
        for (const [id, duration] of Object.entries(lengths)) {
          const trackId = `track${id}`;
          draft.tracks[trackId] = { ...draft.tracks.v1!, id: trackId, clipIds: [id] };
          draft.compositions.c1!.trackOrder.push(trackId);
          draft.clips[id] = { ...pictureClip(id, trackId), duration };
        }
      }),
    );
    const leaves = (pathId: string) =>
      Object.fromEntries(followers(pathId).map((one) => [one.clips[0]!.id, one.leaves]));
    const early = S - frameDuration(projectConfig.format) - pathConfig.bar.least;
    const spread = { A: 0, B: 2 * S, C: early, D: 4 * S };

    const pathId = await newPath();
    await ok(kernel.bus.run(attachPath, { clipIds, pathId }));
    await ok(kernel.bus.run(spacePath, { pathId, delay: 2 * S }));
    expect(leaves(pathId)).toEqual(spread);
    const before = doc();
    expect(outOfPlace(before, pathId)).toEqual([{ clipId: "C", short: true }]);
    await ok(kernel.bus.run(spacePath, { pathId, delay: 2 * S }));
    expect(doc()).toEqual(before);

    // Joining one by one comes to the same, whatever the order.
    const other = await newPath();
    for (const id of ["A", "C", "B", "D"]) {
      await ok(kernel.bus.run(attachPath, { clipIds: [id], pathId: other }));
    }
    expect(leaves(other)).toEqual(spread);

    // One trimmed at its start stays, and doesn't take the others back with it.
    const third = await newPath();
    await ok(
      kernel.bus.run(edit, (draft: ProjectState) => void (draft.clips.C!.duration = 10 * S)),
    );
    await ok(kernel.bus.run(attachPath, { clipIds, pathId: third }));
    await ok(kernel.bus.run(spacePath, { pathId: third, delay: pathConfig.delay.first }));
    const stayed = leaves(third).C!;
    await ok(
      kernel.bus.run(edit, (draft: ProjectState) => {
        Object.assign(draft.clips.C!, { start: S, duration: 9 * S, animationOrigin: S });
      }),
    );
    await ok(kernel.bus.run(spacePath, { pathId: third, delay: 2 * S }));
    expect(leaves(third)).toEqual({ A: 0, B: 2 * S, C: stayed, D: 4 * S });
    expect(outOfPlace(doc(), third)).toEqual([]);
    const spacedOnce = doc();
    await ok(kernel.bus.run(spacePath, { pathId: third, delay: 2 * S }));
    expect(doc()).toEqual(spacedOnce);
  });

  it("a freeze on a path stays still when the others are spaced", async () => {
    await ok(
      kernel.bus.run(edit, (draft: ProjectState) => {
        draft.media.m = { id: "m", name: "a.mp4", path: "/a.mp4", kind: "video", size: 1 };
        draft.clips.a!.mediaId = "m";
        draft.clips.last = pictureClip("last", "v3");
        draft.tracks.v3 = { ...draft.tracks.v1!, id: "v3", clipIds: ["last"] };
        draft.compositions.c1!.trackOrder.push("v3");
      }),
    );
    const pathId = await newPath();
    await ok(kernel.bus.run(attachPath, { clipIds: ["above", "a", "last"], pathId }));
    await ok(kernel.bus.run(freezeFrame, { clipId: "a", at: S }));
    const frozen = () => doc().tracks.v1!.clipIds.map((id) => doc().clips[id]!);
    const before = frozen();
    expect(before.map((clip) => clip.follow?.pathId)).toEqual([pathId, pathId, pathId, undefined]);
    const delay = S / 2;
    const { short } = await ok<{ short: string[] }>(kernel.bus.run(spacePath, { pathId, delay }));
    expect(frozen()).toEqual(before);
    // It leaves too early for the next one to count from it.
    expect(followers(pathId).find((one) => one.clips[0]!.id === "last")?.leaves).toBe(delay);
    expect([short, outOfPlace(doc(), pathId)]).toEqual([[], []]);
    const once = doc();
    await ok(kernel.bus.run(spacePath, { pathId, delay }));
    expect(doc()).toEqual(once);
  });

  it("the parts of a split clip stay one trip", async () => {
    const pathId = await pathWith("a", "above");
    const { created } = await ok<{ created: string[] }>(
      kernel.bus.run(splitAt, { at: S, clipIds: ["above"] }),
    );
    const parts = ["above", created[0]!];
    await ok(kernel.bus.run(spacePath, { pathId, delay: S / 2 }));
    await ok(kernel.bus.run(setTrip, { clipIds: [created[0]!], leave: "now", arrive: "bounce" }));
    expect(followers(pathId)).toHaveLength(2);
    expect(followers(pathId)[1]).toMatchObject({ leaves: S / 2, arrives: (3 * S) / 2 });
    expect(followers(pathId)[1]!.clips.map((clip) => clip.id)).toEqual(parts);
    for (const id of parts) {
      expect(choicesOf(doc().clips[id]!)).toEqual({ leave: "now", arrive: "bounce" });
    }
    const [leaves, arrives] = [S / 5, (8 * S) / 5];
    await ok(kernel.bus.run(retimePath, { clipId: created[0]!, leaves, arrives }));
    expect(followers(pathId)[1]).toMatchObject({ leaves, arrives });
    expect(followers(pathId)[1]!.clips.map((clip) => clip.id)).toEqual(parts);
    expect(
      await code(kernel.bus.run(retimePath, { clipId: "above", leaves, arrives: leaves + 1 })),
    ).toBe("path.too_short");
    const other = await newPath();
    await ok(kernel.bus.run(attachPath, { clipIds: [created[0]!], pathId: other }));
    expect(followers(other).map(({ clips }) => clips.map((clip) => clip.id))).toEqual([parts]);
    const at = S + S / 5;
    const { x, y, rotation } = clipTransform(
      followedClip(doc().clips[parts[1]!]!, at, doc().paths),
    );
    await ok(kernel.bus.run(detachPath, { clipIds: ["above"], at }));
    for (const id of parts) {
      expect(doc().clips[id]!.follow).toBeUndefined();
      expect(clipTransform(doc().clips[id]!)).toMatchObject({ x, y, rotation });
    }
  });

  it("laps and choices leave marks and hand-made curves alone", async () => {
    await pathWith("a");
    await ok(kernel.bus.run(markPath, { clipId: "a", at: S / 4, place: 0.5 }));
    const mark = keysOf("a")[1]!;
    expect(mark).toMatchObject({ t: S / 4, value: 0.5 });
    await ok(kernel.bus.run(setTrip, { clipIds: ["a"], arrive: "overshoot" }));
    const { first: laps } = pathConfig.laps;
    await ok(kernel.bus.run(setTrip, { clipIds: ["a"], repeat: "loop", laps }));
    expect(keysOf("a")[1]).toMatchObject({ id: mark.id, t: mark.t, value: mark.value });
    expect(tripOf(trackOf("a"), laps)).toEqual({ leave: "soft", arrive: "overshoot" });

    const byHand: KeyEase = { kind: "bezier", x1: 0.2, y1: 0, x2: 0.7, y2: 1 };
    await editProgress("a", (keys) => void (keys[1]!.ease = byHand));
    await ok(kernel.bus.run(setTrip, { clipIds: ["a"], leave: "now" }));
    expect(keysOf("a")[1]!.ease).toEqual(byHand);
    expect(tripOf(trackOf("a"), laps)).toEqual({ leave: "now", arrive: null });
  });

  it("a mark keeps the trip's choices", async () => {
    await pathWith("a");
    await ok(kernel.bus.run(setTrip, { clipIds: ["a"], arrive: "bounce" }));
    const before = trackOf("a");
    const { keyId } = await ok<{ keyId: string }>(
      kernel.bus.run(markPath, { clipId: "a", at: S / 2, place: 0.3 }),
    );
    expect(keysOf("a")).toHaveLength(3);
    expect(tripOf(trackOf("a"), 1)).toEqual({ leave: "soft", arrive: "bounce" });
    await ok(kernel.bus.run(markPath, { clipId: "a", keyId, at: S / 4 }));
    expect(keysOf("a")[1]).toMatchObject({ id: keyId, t: S / 4, value: 0.3 });
    await ok(kernel.bus.run(markPath, { clipId: "a", keyId, at: 2 * S, place: 0.6 }));
    const frame = frameDuration(projectConfig.format);
    expect(keysOf("a")[1]).toMatchObject({ id: keyId, t: S - frame, value: 0.6 });
    expect(tripOf(trackOf("a"), 1)).toEqual({ leave: "soft", arrive: "bounce" });
    await ok(kernel.bus.run(unmarkPath, { clipId: "a", keyIds: [keyId] }));
    expect(trackOf("a")).toEqual(before);
  });

  it("a choice stays as it is beside a smooth mark", async () => {
    await pathWith("a");
    await ok(kernel.bus.run(setTrip, { clipIds: ["a"], leave: "now", arrive: "stop" }));
    const mark = async (at: number, place: number) =>
      (await ok<{ keyId: string }>(kernel.bus.run(markPath, { clipId: "a", at, place }))).keyId;
    await mark(S / 4, 0.3);
    const second = await mark(S / 2, 0.6);
    // Straight through the first mark, at 0.6 a second.
    await editProgress("a", (keys) => {
      keys[0]!.ease = { kind: "bezier", x1: 0.4, y1: 0, x2: 0.6, y2: 0.8 };
      keys[1]!.ease = { kind: "bezier", x1: 0.4, y1: 0.2, x2: 0.6, y2: 0.6 };
      keys[1]!.smooth = true;
    });
    expect(tripOf(trackOf("a"), 1)).toEqual({ leave: null, arrive: "stop" });
    await ok(kernel.bus.run(unmarkPath, { clipId: "a", keyIds: [second] }));
    expect(tripOf(trackOf("a"), 1)).toEqual({ leave: null, arrive: "stop" });
    expect(keysOf("a")[1]).not.toHaveProperty("smooth");
    kernel.history.undo();
    await ok(kernel.bus.run(setTrip, { clipIds: ["a"], leave: "now" }));
    expect(tripOf(trackOf("a"), 1)).toEqual({ leave: "now", arrive: "stop" });
  });

  it("a choice stays as it is beside a smooth mark when a ramped trip moves", async () => {
    const pathId = await pathWith("a", "above");
    await ok(kernel.bus.run(setTrip, { clipIds: ["above"], leave: "now", arrive: "stop" }));
    const { leaves, arrives } = followers(pathId)[1]!;
    // On the even line, so the first one is in line though both its sides are straight.
    for (const place of [0.25, 0.5]) {
      const at = leaves + (arrives - leaves) * place;
      await ok(kernel.bus.run(markPath, { clipId: "above", at, place }));
    }
    await editProgress("above", (keys) => void (keys[1]!.smooth = true));
    await ok(kernel.bus.run(setTrip, { clipIds: ["above"], repeat: "loop" }));
    expect(keysOf("above")[1]!.smooth).toBe(true);
    await ok(
      kernel.bus.run(edit, (draft: ProjectState) => {
        draft.clips.above!.animation![KEY_PATHS.speed] = {
          blend: "number",
          shared: true,
          keys: [
            // Even at first: a straight ramp would stretch a trip that keeps its length alike all along.
            { id: "even", t: 0, value: 1 },
            { id: "slow", t: 0.6 * S, value: 1 },
            { id: "fast", t: 2 * S, value: 3 },
          ],
        };
      }),
    );
    const choices = { leave: "now", arrive: "stop" };
    const before = trackOf("above");
    for (const move of [
      () => kernel.bus.run(retimePath, { clipId: "above", leaves: S / 2, arrives: S }),
      () => kernel.bus.run(spacePath, { pathId, delay: S / 2 }),
    ]) {
      await ok(move());
      expect(trackOf("above")).not.toEqual(before);
      expect(choicesOf(doc().clips.above!)).toEqual(choices);
      // The ramp took it out of line.
      expect(keysOf("above")[1]).not.toHaveProperty("smooth");
      kernel.history.undo();
    }
  });
});
