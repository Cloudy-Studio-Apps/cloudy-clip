import { Film } from "lucide-react";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import {
  createKernel,
  defineCommand,
  defineModule,
  defineModuleRef,
  type CommandContext,
  type Kernel,
} from "@/core";
import {
  defineElement,
  defineSharedGroup,
  elementModule,
  elements,
  prop,
  setProps,
  sharedGroups,
} from "@/modules/element";
import {
  createProjectModule,
  KEY_PATHS,
  moveTrackKeys,
  projectRef,
  seedProject,
  withoutKeys,
  type Clip,
  type Keyframe,
  type KeyTrack,
  type KeyValue,
  type ProjectState,
} from "@/modules/project";
import { editKeys } from "./animation.edit";
import { animationModule } from "./animation.module";
import { keyOwners, keyTargets } from "./animation.points";
import { animationRef } from "./animation.ref";
import type { SettleOptions } from "./animation.sides.types";
import type { KeyEdit, KeyOwner } from "./animation.types";
import { defineKeyOwner, defineKeyTarget } from "./logic/define";
import { keyField } from "./logic/field";
import { inLine } from "./logic/slopes";
import { keyAt, reachAt } from "./logic/track";

const S = 1_000_000;
const AMOUNT = "glow.amount";
const SHAPE = "glow.shape";
const TURN = "glow.turn";
const FILL = "glow.fill";
const LINE = "mix.volumeDb";
const Y = "transform.y";
/** Keyed on a clip, but no target declares it any more. */
const GONE = "old.amount";

const glowOf = (clip: Clip) => (clip as Clip & { glow?: Record<string, KeyValue> }).glow;

/** What the fixtures were asked to do, in order. */
let statics: [ownerId: string, path: string, value: KeyValue][];
let after: [ownerId: string, before: Clip][];
/** Clips to delete when a value is made static. */
let doomed: string[];

const commitStatic = (name: string) => async (ctx: CommandContext, id: string, value: KeyValue) => {
  statics.push([id, `glow.${name}`, value]);
  ctx.mutate(ctx.require(projectRef).store, (draft) => {
    Object.assign(draft.clips[id]!, { glow: { ...glowOf(draft.clips[id]!), [name]: value } });
    for (const gone of doomed) delete draft.clips[gone];
  });
};

const glow = defineKeyTarget({
  id: "glow.keys",
  fields: (clip) => [
    keyField.number({
      path: AMOUNT,
      label: String(clip.props.title ?? "Glow amount"),
      section: "Glow",
      shared: true,
      range: { min: 0, max: 1 },
      read: (at) => glowOf(at)?.amount ?? 0,
      commitStatic: commitStatic("amount"),
    }),
    keyField.number({
      path: TURN,
      label: "Glow turn",
      section: "Glow",
      shared: true,
      range: { min: -3600, max: 3600 },
      wrap: 360,
      read: (at) => glowOf(at)?.turn ?? 0,
      commitStatic: commitStatic("turn"),
    }),
    keyField.paint({
      path: FILL,
      label: "Glow fill",
      section: "Glow",
      shared: true,
      read: () => "#000000",
      commitStatic: commitStatic("fill"),
    }),
    keyField.mix({
      path: SHAPE,
      label: "Glow shape",
      section: "Glow",
      shared: true,
      schema: z.object({ points: z.array(z.number().max(100)) }),
      read: (at) => glowOf(at)?.shape ?? { points: [] },
      commitStatic: commitStatic("shape"),
    }),
  ],
  afterWrite(_ctx, ownerId, before) {
    after.push([ownerId, before]);
  },
});

const volume = keyField.number({
  path: LINE,
  label: "Volume",
  section: "Line",
  range: { min: -60, max: 12 },
  read: () => 0,
  commitStatic: async () => {},
});

function lineOf(state: ProjectState, id: string): KeyOwner | undefined {
  const track = state.tracks[id];
  if (track?.kind !== "audio") return undefined;
  const line = track.mix?.volumeLine;
  return {
    id,
    kind: "test.line",
    sound: true,
    animation: line ? { [LINE]: line } : {},
    start: 0,
    end: Number.MAX_SAFE_INTEGER,
    frame: 33_334,
    fps: 30,
    toKeyTime: (time) => time,
    toTimeline: (t) => t,
    fields: [volume],
    read: () => 0,
    write(draft, animation) {
      const target = draft.tracks[id]!;
      target.mix = { volumeDb: 0, pan: 0, ...target.mix, volumeLine: animation?.[LINE] };
    },
  };
}

const line = defineKeyOwner({
  kind: "test.line",
  ids: "a line id",
  find: lineOf,
  animated: (state) =>
    Object.keys(state.tracks).flatMap((id) => {
      const owner = lineOf(state, id);
      return owner?.animation[LINE] ? [owner] : [];
    }),
});

/** A clip with a position, for what `element.setProps` writes. */
const moved = defineElement({
  kind: "test.moved",
  name: "Moved",
  source: "none",
  tracks: ["video"],
  supports: { transform: true },
  properties: {},
  defaults: () => ({}),
  display: () => ({ icon: Film, color: "clip-video", label: "Moved", body: "none" }),
});
const transform = defineSharedGroup({
  id: "transform",
  key: "transform",
  label: "Transform",
  order: 900,
  properties: { x: prop.number(), y: prop.number() },
  defaults: () => ({ x: 0, y: 0, scale: 1, rotation: 0 }),
});

/** Runs a test's own body as one command. */
const runBody = defineCommand({
  id: "animation-fixtures.run",
  label: "Run",
  description: "Runs a function.",
  undoable: true,
  input: z.custom<(ctx: CommandContext) => Promise<void>>((body) => typeof body === "function"),
  run: (ctx, body) => body(ctx),
});

const fixtures = defineModule({
  ref: defineModuleRef<Record<string, never>>("animation-fixtures"),
  name: "fixtures",
  tier: "feature",
  requires: ["project", "animation", "element"],
  commands: [runBody],
  setup({ contribute }) {
    contribute(keyTargets, glow);
    contribute(keyOwners, line);
    contribute(elements, moved);
    contribute(sharedGroups, transform);
    return { api: {} };
  },
});

const numbers = (...values: number[]): KeyTrack => ({
  blend: "number",
  shared: true,
  min: 0,
  max: 1,
  keys: values.map((value, i) => ({ id: `k${i}`, t: i * S, value })),
});
const paints = (...values: KeyValue[]): KeyTrack => ({
  blend: "paint",
  keys: values.map((value, i) => ({ id: `p${i}`, t: i * S, value })),
});

const shapes = (...points: unknown[]): KeyTrack => ({
  blend: "mix",
  shared: true,
  keys: points.map((value, i) => ({ id: `m${i}`, t: i * S, value: { points: value } as KeyValue })),
});
const clip = (id: string, start: number, animation?: Clip["animation"]): Clip => ({
  id,
  trackId: "v1",
  kind: "test.glow",
  start,
  duration: 4 * S,
  sourceIn: 0,
  props: {},
  ...(animation && { animation }),
});

/** Goes up through its middle key, smooth, at one speed: 100 a second. */
const rise: KeyTrack = {
  blend: "number",
  shared: true,
  keys: [
    { id: "low", t: 0, value: 0, ease: { kind: "bezier", x1: 0.4, y1: 0, x2: 0.6, y2: 0.6 } },
    {
      id: "mid",
      t: S,
      value: 100,
      ease: { kind: "bezier", x1: 0.4, y1: 0.4, x2: 0.6, y2: 1 },
      smooth: true,
    },
    { id: "high", t: 2 * S, value: 200 },
  ],
};

let kernel: Kernel;
const doc = () => kernel.modules.require(projectRef).store.getState();
const api = () => kernel.modules.require(animationRef);

async function run(body: (ctx: CommandContext) => Promise<void>) {
  const result = await kernel.bus.run(runBody, body);
  if (!result.ok) throw new Error(`command failed: ${result.error.code}`);
}
const write = (...edits: KeyEdit[]) => run((ctx) => api().write(ctx, edits));

/** Writes edits that must be refused with nothing changed, and gives the failure. */
async function refused(...edits: KeyEdit[]) {
  const before = doc();
  const result = await kernel.bus.run(runBody, (ctx) => api().write(ctx, edits));
  if (result.ok) throw new Error("expected a failure");
  expect(doc()).toBe(before);
  return result.error;
}

beforeEach(async () => {
  statics = [];
  after = [];
  doomed = [];
  const track = { muted: false, hidden: false };
  kernel = await createKernel();
  await kernel.modules.loadAll([
    createProjectModule(
      seedProject({
        trackOrder: ["v2", "a1", "v1"],
        tracks: {
          v1: { ...track, id: "v1", kind: "video", name: "V1", clipIds: ["plain", "keyed"] },
          a1: { ...track, id: "a1", kind: "audio", name: "A1", clipIds: [] },
          v2: { ...track, id: "v2", kind: "video", name: "V2", clipIds: ["top"] },
        },
        clips: {
          plain: clip("plain", 0),
          keyed: clip("keyed", 5 * S, { [AMOUNT]: numbers(0, 1, 5), [GONE]: numbers(3) }),
          top: { ...clip("top", 0), trackId: "v2" },
        },
      }),
    ),
    animationModule,
    elementModule,
    fixtures,
  ]);
});

describe("keyAt", () => {
  it("on a slowed clip a key takes over only the one on its frame", async () => {
    const change = (edit: (clip: Clip) => void) =>
      run(async (ctx) =>
        ctx.mutate(ctx.require(projectRef).store, (draft) => edit(draft.clips.plain!)),
      );
    await change((clip) => {
      clip.speed = { rate: 0.1, pitchCorrection: true, reversed: false };
    });
    const set = async (frames: number, value: number) => {
      const owner = api().owner(doc(), "plain")!;
      const at = frames * owner.frame;
      const { track } = keyAt(owner, api().field(owner, AMOUNT)!, at, value);
      await write({ ownerId: "plain", tracks: { [AMOUNT]: track } });
      return doc().clips.plain!.animation![AMOUNT]!.keys.map((key) => key.value);
    };
    expect(await set(0, 0.2)).toEqual([0.2]);
    expect(await set(2, 0.5)).toEqual([0.2, 0.5]);
    expect(await set(2, 0.8)).toEqual([0.2, 0.8]);

    // Where the speed jumps, frames are close together before a key and far apart after it.
    const jump = 30;
    await change((clip) => {
      const start: Keyframe = { id: "slow", t: 0, value: 0.1, ease: { kind: "hold" } };
      const t = (jump * api().owner(doc(), "plain")!.frame) / 10;
      const keys = [start, { id: "fast", t, value: 10 }];
      clip.animation = { [KEY_PATHS.speed]: { blend: "number", shared: true, keys } };
    });
    const frames = [0, 10, 20, 27, 29, 60];
    for (const frame of frames) await set(frame, frame / 100);
    const owner = api().owner(doc(), "plain")!;
    const track = owner.animation[AMOUNT]!;
    const landing = new Map([[track.keys.at(-1)!.id, owner.toKeyTime(jump * owner.frame)]]);
    const moved = moveTrackKeys(track, landing, (t) => reachAt(owner, t));
    expect(moved.keys).toHaveLength(frames.length);
    expect(await set(jump, 1)).toEqual([0, 0.1, 0.2, 0.27, 0.29, 1, 0.6]);
  });
});

describe("animation.write", () => {
  it("writes a clip and another owner in one undo step", async () => {
    const before = doc();
    const track = numbers(0, 1);
    await write(
      { ownerId: "plain", tracks: { [AMOUNT]: track } },
      { ownerId: "a1", tracks: { [LINE]: numbers(-6, 0) } },
    );
    expect(doc().clips.plain!.animation).toEqual({ [AMOUNT]: track });
    expect(doc().tracks.a1!.mix?.volumeLine?.keys).toHaveLength(2);
    expect(kernel.history.getSnapshot().past).toHaveLength(1);
    kernel.history.undo();
    expect(doc()).toEqual(before);
  });

  it("changes nothing when one edit fails", async () => {
    const good = { ownerId: "plain", tracks: { [AMOUNT]: numbers(1) } };
    const unknown = await refused(good, { ownerId: "a1", tracks: { "glow.none": numbers(1) } });
    expect(unknown.code).toBe("animation.not_keyable");
    const missing = await refused(good, { ownerId: "gone", tracks: {} });
    expect(missing.code).toBe("animation.owner_not_found");
    const bad = await refused(good, { ownerId: "keyed", tracks: { [AMOUNT]: numbers(0, 1, 6) } });
    expect(bad).toMatchObject({
      code: "animation.invalid_value",
      details: { ownerId: "keyed", path: AMOUNT, keyId: "k2" },
    });
    expect([statics, after]).toEqual([[], []]);
  });

  it("refuses a value the field can't hold, and a value curve on a mix", async () => {
    const curved = shapes([0], [1]);
    curved.keys[0]!.ease = { kind: "value", x1: 0.3, v1: 5, x2: 0.7, v2: 5 };
    const [first, second] = numbers(0, 1).keys as [Keyframe, Keyframe];
    const endless = { kind: "bezier", x1: 0.3, y1: Infinity, x2: 0.7, y2: 1 } as const;
    const keyed = (...keys: Keyframe[]): KeyTrack => ({ ...numbers(), keys });
    for (const [path, track, message] of [
      [AMOUNT, numbers(0, 2), "from 0 to 1"],
      [AMOUNT, numbers(NaN), "takes a number"],
      [SHAPE, shapes([1, 200]), "points.1"],
      [SHAPE, shapes([1, undefined]), "points.1"],
      [SHAPE, shapes(new Date(0)), "points"],
      [SHAPE, curved, "value curve"],
      [AMOUNT, keyed({ ...first, ease: endless }, second), "y1 is Infinity"],
      [AMOUNT, { ...numbers(1), blend: "color" }, "color"],
      [AMOUNT, keyed({ ...first, t: NaN }), "time"],
      [AMOUNT, keyed(first, { ...second, id: first.id }), "id"],
      [FILL, paints("red"), "gradient"],
      [FILL, paints({ type: "linear", angle: 0, stops: [] }), "gradient"],
    ] as const) {
      const error = await refused({ ownerId: "plain", tracks: { [path]: track } });
      expect(error.code).toBe("animation.invalid_value");
      expect(error.message).toContain(message);
    }
    await write({ ownerId: "plain", tracks: { [AMOUNT]: keyed(second, first) } });
    expect(doc().clips.plain!.animation![AMOUNT]).toEqual(numbers(0, 1));
    const stop = { at: 0, color: "#FF0000", opacity: 1 };
    const gradient = { type: "linear", angle: 0, stops: [stop, { ...stop, at: 1 }] };
    await write({ ownerId: "plain", tracks: { [FILL]: paints("#00FF00", gradient) } });
    const stored = doc().clips.plain!.animation![FILL]!.keys.map((key) => key.value);
    expect(stored).toMatchObject(["#00ff00", { stops: [{ color: "#ff0000" }, {}] }]);
  });

  it("lets an old key past its range be moved", async () => {
    const later = (track: KeyTrack): KeyTrack => ({
      ...track,
      keys: track.keys.map((key) => ({ ...key, t: key.t + 100_000 })),
    });
    const keys = [
      { ownerId: "keyed", path: AMOUNT, keyId: "k2" },
      { ownerId: "keyed", path: GONE, keyId: "k0" },
    ];
    const seen: [string, string | undefined][] = [];
    await run((ctx) =>
      editKeys(ctx, keys, ({ path, field, track }) => {
        seen.push([path, field?.path]);
        return later(track);
      }),
    );
    expect(seen).toEqual([
      [AMOUNT, AMOUNT],
      [GONE, undefined],
    ]);
    expect(doc().clips.keyed!.animation).toEqual({
      [AMOUNT]: later(numbers(0, 1, 5)),
      [GONE]: later(numbers(3)),
    });
    const changed = await refused({ ownerId: "keyed", tracks: { [AMOUNT]: numbers(0, 1, 6) } });
    expect(changed.code).toBe("animation.invalid_value");
  });

  it("runs a target's afterWrite once per clip, with the clip as it was", async () => {
    const { plain, keyed } = doc().clips;
    await write(
      { ownerId: "plain", tracks: { [AMOUNT]: numbers(1), [SHAPE]: shapes([1], [2]) } },
      { ownerId: "keyed", tracks: { [AMOUNT]: undefined }, statics: { [AMOUNT]: 1 } },
      { ownerId: "plain", tracks: { [SHAPE]: shapes([3]) } },
    );
    expect(after.map(([id]) => id)).toEqual(["plain", "keyed"]);
    expect(after[0]![1]).toBe(plain);
    expect(after[1]![1]).toBe(keyed);
    expect(doc().clips.plain!.animation![SHAPE]).toEqual(shapes([3]));
  });

  it("keeps the last key's value when its track goes", async () => {
    const amounts = ["k0", "k1", "k2", "k1"].map((keyId) => ({
      ownerId: "keyed",
      path: AMOUNT,
      keyId,
    }));
    const keys = [...amounts, { ownerId: "keyed", path: GONE, keyId: "k0" }];
    await run((ctx) =>
      editKeys(ctx, keys, ({ track, picked }) => {
        expect(picked).toEqual(track.keys);
        return withoutKeys(track, new Set(picked.map(({ id }) => id)));
      }),
    );
    // The last key held 5, past the field's 0 to 1; the value without a field has nowhere to stay.
    expect(statics).toEqual([["keyed", AMOUNT, 1]]);
    expect(glowOf(doc().clips.keyed!)).toEqual({ amount: 1 });
    expect(doc().clips.keyed!).not.toHaveProperty("animation");
    // Brought into its range as playing does, by whole turns.
    await write({ ownerId: "plain", tracks: { [TURN]: undefined }, statics: { [TURN]: 3700 } });
    expect(statics.at(-1)).toEqual(["plain", TURN, 3340]);
  });

  it("goes on with the rest when an owner is deleted on the way", async () => {
    doomed = ["keyed", "plain"];
    await write(
      { ownerId: "keyed", tracks: { [AMOUNT]: undefined }, statics: { [AMOUNT]: 1, [SHAPE]: {} } },
      { ownerId: "plain", tracks: { [AMOUNT]: numbers(1) }, statics: { [SHAPE]: {} } },
      { ownerId: "top", tracks: { [AMOUNT]: numbers(1) } },
    );
    expect(statics).toEqual([["keyed", AMOUNT, 1]]);
    expect(after.map(([id]) => id)).toEqual(["top"]);
    expect(Object.keys(doc().clips)).toEqual(["top"]);
  });

  it("finds a changed clip's fields, not the old ones", async () => {
    const before = doc();
    const label = (state: ProjectState) => api().field(api().owner(state, "plain")!, AMOUNT)?.label;
    expect(label(before)).toBe("Glow amount");
    await run(async (ctx) =>
      ctx.mutate(ctx.require(projectRef).store, (draft) => {
        draft.clips.plain!.props = { title: "Renamed" };
      }),
    );
    expect(label(doc())).toBe("Renamed");
    expect(label(before)).toBe("Glow amount");
    expect(api().owner(doc(), "plain")).toBe(api().owner(doc(), "plain"));
  });
});

describe("smooth keys", () => {
  beforeEach(() =>
    run(async (ctx) => {
      ctx.mutate(ctx.require(projectRef).store, (draft) => {
        const risen = clip("risen", 5 * S, { [Y]: rise });
        draft.clips.risen = { ...risen, trackId: "v2", kind: "test.moved" };
        draft.tracks.v2!.clipIds.push("risen");
      });
    }),
  );

  const track = () => doc().clips.risen!.animation![Y]!;
  const middle = () => track().keys.findIndex(({ id }) => id === "mid");
  const straight = () => inLine(api().owner(doc(), "risen")!, track(), middle());
  const setY = async (at: number, y: number) => {
    const input = { clipIds: ["risen"], patch: { transform: { y } }, at: 5 * S + at };
    expect((await kernel.bus.run(setProps, input)).ok).toBe(true);
  };
  /** The track with its middle key at another value, its curves as they were. */
  const raised = (value: number): KeyTrack => ({
    ...rise,
    keys: rise.keys.map((key) => (key.id === "mid" ? { ...key, value } : key)),
  });

  it("stay in line when their value, or one beside them, changes in the inspector", async () => {
    expect(straight()).toBe(true);
    await setY(S, 160);
    expect(track().keys[1]).toMatchObject({ value: 160, smooth: true });
    expect(straight()).toBe(true);
    await setY(1.5 * S, 20);
    expect(track().keys.map(({ value }) => value)).toEqual([0, 160, 20, 200]);
    expect(track().keys[1]!.smooth).toBe(true);
    expect(straight()).toBe(true);
  });

  it("are left as given when the edit names them, or asks for no settling", async () => {
    for (const settle of [{ named: new Set(["mid"]) }, false] as (SettleOptions | false)[]) {
      const next = raised(settle ? 160 : 170);
      await run((ctx) => api().write(ctx, [{ ownerId: "risen", tracks: { [Y]: next } }], settle));
      expect(track()).toEqual(next);
    }
  });

  it("settle, in a call with several edits, as with a call for each", async () => {
    // Not smooth after the first, so the second finds the key as it is and turns nothing.
    const keys = raised(160).keys.map(({ smooth: _smooth, ...key }) => key);
    const edits = [{ ...rise, keys }, raised(160)].map((next): KeyEdit => ({
      ownerId: "risen",
      tracks: { [Y]: next },
    }));
    for (const edit of edits) await write(edit);
    const apart = track();
    edits.forEach(() => kernel.history.undo());
    expect(track()).toEqual(rise);
    await write(...edits);
    expect(track()).toEqual(apart);
  });

  it("aren't written again when nothing about them changed", async () => {
    const before = doc();
    await write({ ownerId: "risen", tracks: { [Y]: { ...rise, keys: [...rise.keys] } } });
    expect(doc()).toBe(before);
  });

  it("settle in the order of time, however the keys are given", async () => {
    await write({ ownerId: "risen", tracks: { [Y]: raised(160) } });
    const inOrder = track();
    kernel.history.undo();
    await write({
      ownerId: "risen",
      tracks: { [Y]: { ...rise, keys: [...raised(160).keys].reverse() } },
    });
    expect(track()).toEqual(inOrder);
    expect(straight()).toBe(true);
  });
});
