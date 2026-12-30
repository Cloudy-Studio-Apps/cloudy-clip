import { Film } from "lucide-react";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { createKernel, defineModule, defineModuleRef, LOCAL_ACTOR, type Kernel } from "@/core";
import {
  animationModule,
  animationRef,
  defineKeyOwner,
  defineKeyTarget,
  inLine,
  keyField,
  keyOwners,
  keyTargets,
  sideHandle,
  type KeyOwner,
  type KeyRef,
  type KeySide,
} from "@/modules/animation";
import { audioModule, resetSound, setSound } from "@/modules/audio";
import {
  defineElement,
  defineSharedGroup,
  elementModule,
  elements,
  prop,
  sharedGroups,
} from "@/modules/element";
import {
  createProjectModule,
  keyEase,
  mirrorEase,
  presetEase,
  animatedClip,
  projectRef,
  seedProject,
  segmentHandles,
  soundOf,
  trackValue,
  type Clip,
  type KeyEase,
  type KeyTrack,
  type ProjectState,
  type KeyValue,
} from "@/modules/project";
import { copyKeys, pasteKeys } from "./keyframe.clipboard.commands";
import { changeKeys } from "./keyframe.change.command";
import { clearKeys } from "./keyframe.commands";
import { duplicateKeys } from "./keyframe.duplicate.command";
import { easeKeys, setEase, setLoop } from "./keyframe.ease.commands";
import { moveKeys, removeKeys, setKey, setKeys, setKeyValues } from "./keyframe.edit.commands";
import { setSide } from "./keyframe.side.command";
import { keyframeModule } from "./keyframe.module";
import { keyframeRef } from "./keyframe.ref";
import { toPoints } from "./keyframe.points.command";
import { scaleKeys } from "./keyframe.scale.command";
import { writeKeySpan } from "./keyframe.span.command";
import type { GraphEdit, GripScene } from "./keyframe.grips.types";
import { previewEdit } from "./logic/edits";
import { FIT, withScales } from "./logic/scale";
import { GRAPH_VIEWS } from "./logic/views";
import { handleSpots, pullHandle } from "./logic/handles";
import { parseRef, refId } from "./logic/picking";
import { pasteTargets } from "./logic/scope";
import { smoothChanges } from "./logic/smooth";
import { saveEdit } from "./ui/grip.drag";

const S = 1_000_000;

/** The id of the curve an ease is called by. */
const presetOf = (ease: KeyEase | undefined) =>
  kernel.modules.require(keyframeRef).curves.nameOf(ease)?.id ?? "custom";

const testElement = defineElement({
  kind: "test.keyed",
  name: "Keyed",
  source: "none",
  tracks: ["video"],
  supports: { transform: true },
  properties: { content: prop.string() },
  defaults: () => ({ content: "" }),
  display: () => ({ icon: Film, color: "clip-video", label: "Keyed", body: "none" }),
});

const bareElement = defineElement({
  kind: "test.bare",
  name: "Bare",
  source: "none",
  tracks: ["video"],
  supports: {},
  properties: { content: prop.string() },
  defaults: () => ({ content: "" }),
  display: () => ({ icon: Film, color: "clip-video", label: "Bare", body: "none" }),
});

const group = defineSharedGroup({
  id: "transform",
  key: "transform",
  label: "Transform",
  order: 900,
  properties: {
    x: prop.number(),
    y: prop.number(),
    scale: prop.number({ min: 0.01, max: 20 }),
  },
  defaults: () => ({ x: 0, y: 0, scale: 1, rotation: 0 }),
});

const glowOf = (clip: Clip) => (clip as Clip & { glow?: Record<string, KeyValue> }).glow;

/** A color and a plain object that can be keyed, under the clip's own `glow`. */
const glow = defineKeyTarget({
  id: "glow.keys",
  fields: () => [
    keyField.color({
      path: "glow.color",
      label: "Glow color",
      section: "Glow",
      shared: true,
      read: (at) => glowOf(at)?.color ?? "#000000",
      commitStatic: async () => {},
    }),
    keyField.mix({
      path: "glow.shape",
      label: "Glow shape",
      section: "Glow",
      shared: true,
      schema: z.object({ size: z.number().max(100), points: z.array(z.number()) }),
      read: (at) => glowOf(at)?.shape ?? { size: 0, points: [] },
      commitStatic: async () => {},
    }),
  ],
});

/** An owner that isn't a clip, as a volume line is: one field, kept beside the document. */
type Lined = ProjectState & { line?: Record<string, KeyTrack> };
const lineOwner = (state: Lined, id: string): KeyOwner | undefined =>
  id !== "line"
    ? undefined
    : {
        id,
        kind: "test.line",
        sound: true,
        animation: state.line ?? {},
        start: 0,
        end: Number.MAX_SAFE_INTEGER,
        frame: 33_333,
        fps: 30,
        toKeyTime: (time) => time,
        toTimeline: (t) => t,
        fields: [
          keyField.number({
            path: "line.level",
            label: "Level",
            section: "Line",
            read: () => 0,
            commitStatic: async () => {},
          }),
        ],
        read: () => 0,
        write: (draft, animation) => void ((draft as Lined).line = animation),
      };

const fixtures = defineModule({
  ref: defineModuleRef<Record<string, never>>("keyframe-test-fixtures"),
  name: "fixtures",
  tier: "feature",
  requires: ["element", "animation"],
  commands: [],
  mcpTools: [],
  setup({ contribute }) {
    contribute(elements, testElement, bareElement);
    contribute(sharedGroups, group);
    contribute(keyTargets, glow);
    contribute(
      keyOwners,
      defineKeyOwner({
        kind: "test.line",
        ids: "line",
        find: lineOwner,
        animated: () => [],
      }),
    );
    return { api: {} };
  },
});

/** Stands in for a module the keyframe module needs only for its panel. */
const stub = (id: string) =>
  defineModule({
    ref: defineModuleRef<Record<string, never>>(id),
    name: id,
    tier: "feature",
    commands: [],
    mcpTools: [],
    setup: () => ({ api: {} }),
  });

let kernel: Kernel;
const bus = () => kernel.bus;
const doc = () => kernel.modules.require(projectRef).store.getState();
const clipOf = (id: string) => doc().clips[id]!;
const trackOf = (id: string, path: string) => clipOf(id).animation![path]!;
const keyTime = (ref: KeyRef) =>
  trackOf(ref.ownerId, ref.path).keys.find((k) => k.id === ref.keyId)!.t;
const api = () => kernel.modules.require(keyframeRef);

async function run<T>(
  promise: Promise<{ ok: true; value: T } | { ok: false; error: { code: string } }>,
) {
  const result = await promise;
  if (!result.ok) throw new Error(`command failed: ${result.error.code}`);
  return result.value;
}

async function code(
  promise: Promise<{ ok: true; value: unknown } | { ok: false; error: { code: string } }>,
) {
  const result = await promise;
  if (result.ok) throw new Error("expected a failure");
  return result.error.code;
}

const clip = (id: string, start: number, animation: Clip["animation"]): Clip => ({
  id,
  trackId: "v1",
  kind: "test.keyed",
  props: {},
  start,
  sourceIn: 0,
  duration: 6 * S,
  animation,
});

/** Keys 0 to 100 on a clip in 3 s with a curve, and the value at 50 times on the way. */
async function eased(ease: string) {
  const place = { ownerId: "plain", path: "transform.x" };
  const { key } = await run(bus().run(setKey, { ...place, at: 2 * S, value: 0, ease }));
  await run(bus().run(setKey, { ...place, at: 5 * S, value: 100 }));
  const values = () =>
    Array.from({ length: 50 }, (_, i) =>
      Number(trackValue(trackOf(place.ownerId, place.path), Math.round(((i + 0.5) * 3 * S) / 50))),
    );
  return { ref: { ...place, keyId: key }, values };
}

const furthest = (a: readonly number[], b: readonly number[]) =>
  Math.max(...a.map((value, i) => Math.abs(value - b[i]!)));

const keys = (...at: number[]) => at.map((t, i) => ({ id: `k${t / S}`, t, value: (i + 1) * 10 }));

beforeEach(async () => {
  kernel = await createKernel();
  const state = seedProject();
  const clips = [
    clip("a", 2 * S, {
      "transform.x": { blend: "number", shared: true, keys: keys(S, 2 * S, 3 * S) },
    }),
    clip("b", 0, { "transform.x": { blend: "number", shared: true, keys: keys(0, 2 * S) } }),
    clip("only", 0, {
      "transform.x": { blend: "number", shared: true, keys: [{ id: "o", t: S, value: 40 }] },
    }),
    clip("jumps", 0, {
      "transform.flip": {
        blend: "step",
        keys: [
          { id: "j1", t: S, value: true },
          { id: "j2", t: 2 * S, value: false },
        ],
      },
    }),
    clip("plain", 2 * S, undefined),
    { ...clip("bare", 0, undefined), kind: "test.bare" },
  ];
  for (const c of clips) {
    state.clips[c.id] = c;
    state.tracks.v1!.clipIds.push(c.id);
  }
  state.clips.snd = { ...clip("snd", 0, undefined), trackId: "a1", kind: "test.bare" };
  state.clips.placed = { ...state.clips.snd, id: "placed", compositionRef: "other" };
  state.tracks.a1!.clipIds.push("snd", "placed");
  await kernel.modules.loadAll([
    createProjectModule(state),
    animationModule,
    elementModule,
    stub("preview"),
    stub("inspector"),
    stub("timeline"),
    fixtures,
    keyframeModule,
    audioModule,
  ]);
});

describe("keyframe.setMany", () => {
  it("keys two fields in one undo step", async () => {
    await run(
      bus().run(setKeys, { ownerId: "plain", paths: ["transform.x", "transform.y"], at: 3 * S }),
    );
    expect(clipOf("plain").animation).toHaveProperty(["transform.x"]);
    expect(clipOf("plain").animation).toHaveProperty(["transform.y"]);
    kernel.history.undo();
    expect(clipOf("plain").animation).toBeUndefined();
  });
});

describe("keyframe.setSide", () => {
  it("switches a handle and sets its speed, and refuses a speed on a hold", async () => {
    const { ref } = await eased("ease");
    const keys = [ref];
    const out = () => {
      const owner = kernel.modules.require(animationRef).owner(doc(), ref.ownerId)!;
      return sideHandle(owner, trackOf(ref.ownerId, ref.path), 0, "out")!;
    };
    const set = (input: { handle?: boolean; hold?: boolean; speed?: number }) =>
      bus().run(setSide, { keys, side: "out", ...input });

    expect(await run(set({ handle: false }))).toEqual({ changed: 1 });
    expect(out().reach).toBe(0);
    await run(set({ handle: true }));
    expect(out().reach).toBeGreaterThan(0);
    await run(set({ speed: 80 }));
    expect(out().speed).toBeCloseTo(80, 1);
    const before = doc();
    expect(await code(set({ hold: true, speed: 10 }))).toBe("animation.invalid_value");
    expect(doc()).toBe(before);
  });
});

describe("keyframe.set", () => {
  it("a new animation eases, and a sound's starts even", async () => {
    const curves = async (ownerId: string, path: string, ease?: KeyEase) => {
      await run(bus().run(setKey, { ownerId, path, at: 3 * S, value: 0, ease }));
      await run(bus().run(setKey, { ownerId, path, at: 4 * S, value: -10 }));
      return trackOf(ownerId, path).keys.map((key) => key.ease && presetOf(key.ease));
    };
    expect(await curves("plain", "transform.x")).toEqual(["ease", "ease"]);
    // No curve at all, so a project with only sound keys saves the same text.
    expect(await curves("snd", "sound.volumeDb")).toEqual([undefined, undefined]);
    expect(await curves("plain", "transform.y", { kind: "hold" })).toEqual(["hold", "hold"]);
  });

  it("adds a key with the current value at a timeline time", async () => {
    const { key } = await run(
      bus().run(setKey, { ownerId: "plain", path: "transform.x", at: 3 * S }),
    );
    expect(trackOf("plain", "transform.x").keys).toEqual([
      expect.objectContaining({ id: key, t: S, value: 0 }),
    ]);
  });

  it("keying a key that is already there keeps its value, though a Jump shows the next one", async () => {
    const at = { ownerId: "a", path: "transform.x", keyId: "k2" };
    await run(bus().run(setEase, { changes: [{ key: at, ease: "jump" }] }));
    const values = () => trackOf("a", "transform.x").keys.map(({ value }) => value);
    const time = 4 * S;
    await run(bus().run(setKeys, { ownerId: "a", paths: ["transform.x"], at: time }));
    expect(values()).toEqual([10, 20, 30]);
    await run(bus().run(setKey, { ownerId: "a", path: "transform.x", at: time, ease: "hold" }));
    expect(values()).toEqual([10, 20, 30]);
    expect(presetOf(trackOf("a", "transform.x").keys[1]!.ease)).toBe("hold");
  });

  it("copies the field's limits to the track", async () => {
    await run(bus().run(setKey, { ownerId: "plain", path: "transform.scale", at: 2 * S }));
    expect(trackOf("plain", "transform.scale")).toMatchObject({
      blend: "number",
      shared: true,
      min: 0.01,
      max: 20,
    });
  });

  it("refuses a field that can't be keyed and a value out of range", async () => {
    expect(await code(bus().run(setKey, { ownerId: "plain", path: "content", at: 0 }))).toBe(
      "animation.not_keyable",
    );
    expect(
      await code(
        bus().run(setKey, { ownerId: "plain", path: "transform.scale", at: 0, value: 99 }),
      ),
    ).toBe("animation.invalid_value");
    expect(clipOf("plain").animation).toBeUndefined();
  });
});

describe("keyframe.move", () => {
  const refA = { ownerId: "a", path: "transform.x", keyId: "k1" };
  const refB = { ownerId: "b", path: "transform.x", keyId: "k2" };

  it("moves keys of two clips as one undo step", async () => {
    const [oldA, oldB] = [keyTime(refA), keyTime(refB)];
    await run(bus().run(moveKeys, { keys: [refA, refB], delta: S }));
    expect(keyTime(refA)).toBe(oldA + S);
    expect(keyTime(refB)).toBe(oldB + S);
    kernel.history.undo();
    expect(keyTime(refA)).toBe(oldA);
    expect(keyTime(refB)).toBe(oldB);
  });

  it("stops a key at the clip's edge", async () => {
    await run(bus().run(moveKeys, { keys: [refA], delta: 100 * S }));
    expect(keyTime(refA)).toBe(6 * S - 1);
  });

  it("keys outside their clip keep their spacing when moved", async () => {
    const picked = [refA, { ...refA, keyId: "k2" }];
    const { keys } = await run(bus().run(duplicateKeys, { keys: picked, delta: 10 * S }));
    const times = () => keys.map(keyTime);
    expect(times()).toEqual([11 * S, 12 * S]);
    await run(bus().run(moveKeys, { keys, delta: -S }));
    expect(times()).toEqual([10 * S, 11 * S]);
    await run(bus().run(moveKeys, { keys, delta: -5.5 * S }));
    expect(times()).toEqual([4.5 * S, 5.5 * S]);
  });

  it("writes nothing when any key is gone", async () => {
    const old = keyTime(refA);
    const failed = await code(
      bus().run(moveKeys, { keys: [refA, { ...refB, keyId: "gone" }], delta: S }),
    );
    expect(failed).toBe("animation.key_not_found");
    expect(keyTime(refA)).toBe(old);
  });
});

describe("keyframe.remove", () => {
  it("forgets selected keys that are gone", async () => {
    const ref = { ownerId: "a", path: "transform.x", keyId: "k1" };
    api().view.setState({ selection: [ref] });
    await run(bus().run(removeKeys, { keys: [ref] }));
    expect(api().view.getState().selection).toEqual([]);
    // Still there, but in a composition that isn't open any more.
    api().view.setState({ selection: [{ ...ref, keyId: "k2" }] });
    kernel.modules.require(projectRef).view.setOpen(LOCAL_ACTOR, null);
    expect(api().view.getState().selection).toEqual([]);
  });

  it("leaves the last key's value as the static value", async () => {
    await run(
      bus().run(removeKeys, { keys: [{ ownerId: "only", path: "transform.x", keyId: "o" }] }),
    );
    expect(clipOf("only").animation).toBeUndefined();
    expect(clipOf("only").transform!.x).toBe(40);
  });
});

describe("keyframe.clear", () => {
  it("clears a track to the value at `at`", async () => {
    // Clip a starts at 2s; at 3.5s its content is at 1.5s: halfway from 10 to 20.
    await run(bus().run(clearKeys, { ownerId: "a", paths: ["transform.x"], at: 3.5 * S }));
    expect(clipOf("a").animation).toBeUndefined();
    expect(clipOf("a").transform!.x).toBeCloseTo(15);
  });
});

describe("keyframe.setEase", () => {
  const refA = { ownerId: "a", path: "transform.x", keyId: "k1" };
  const refB = { ownerId: "a", path: "transform.x", keyId: "k2" };

  it("sets a preset by name on many keys", async () => {
    await run(
      bus().run(setEase, {
        changes: [
          { key: refA, ease: "overshoot" },
          { key: refB, ease: "overshoot", smooth: true },
        ],
      }),
    );
    const keys = trackOf("a", "transform.x").keys;
    expect(presetOf(keys[0]!.ease)).toBe("overshoot");
    expect(keys[1]!.smooth).toBe(true);
  });

  it("takes the last key's unseen curve along, so a key added after goes on as the row looks", async () => {
    const x = { ownerId: "plain", path: "transform.x" };
    const key = async (at: number, value: number) => ({
      ...x,
      keyId: (await run(bus().run(setKey, { ...x, at, value }))).key,
    });
    const curves = () => trackOf("plain", "transform.x").keys.map(({ ease }) => presetOf(ease));
    const first = await key(3 * S, 0);
    const last = await key(5 * S, 300);
    expect(curves()).toEqual(["ease", "ease"]);
    await run(bus().run(setEase, { changes: [{ key: first, ease: "linear" }] }));
    kernel.history.undo();
    expect(curves()).toEqual(["ease", "ease"]);
    kernel.history.redo();
    await key(7 * S, -200);
    expect(curves()).toEqual(["linear", "linear", "linear"]);
    // One given on purpose stays, here and when the stretch before it eases.
    kernel.history.undo();
    const changes = [
      { key: first, ease: "snap" },
      { key: last, ease: "linear" },
    ];
    await run(bus().run(setEase, { changes }));
    expect(curves()).toEqual(["snap", "linear"]);
    await run(bus().run(easeKeys, { keys: [last], side: "in" }));
    expect(curves()).toEqual(["custom", "linear"]);
    // Picked, the last key takes the new curve all the same, here after a cut that gave the key
    // before it another one than its own.
    await run(
      bus().run(setEase, { changes: [first, last].map((k) => ({ key: k, ease: "ease" })) }),
    );
    const middle = await key(4.5 * S, 90);
    expect(curves()).toEqual(["custom", "custom", "ease"]);
    await run(bus().run(setEase, { changes: [{ key: middle, ease: "linear" }] }));
    expect(curves()).toEqual(["custom", "linear", "ease"]);
    await run(bus().run(easeKeys, { keys: [middle, last], amount: 0.8 }));
    await key(7 * S, -200);
    const [, , before, after] = trackOf("plain", "transform.x").keys;
    expect(before!.ease).toMatchObject({ kind: "bezier", x1: 0.8, y1: 0, x2: 0.2, y2: 1 });
    expect(after!.ease).toEqual(before!.ease);
    // One given to the last key itself stays, though its new value refits the curve before it.
    const tall = { kind: "bezier", x1: 0.3, y1: 5, x2: 0.7, y2: 1 } as const;
    const y = { ownerId: "plain", path: "transform.y" };
    await run(bus().run(setKey, { ...y, at: 3 * S, value: 0, ease: tall }));
    await run(bus().run(setKey, { ...y, at: 5 * S, value: 10 }));
    await run(bus().run(setKey, { ...y, at: 5 * S, value: 300, ease: "snap" }));
    expect(presetOf(trackOf("plain", "transform.y").keys[1]!.ease)).toBe("snap");
  });

  it("drops smooth when a preset takes the handles out of line", async () => {
    const values = [refA, refB, { ...refA, keyId: "k3" }].map((key, i) => ({
      ...key,
      value: i * 50,
    }));
    await run(bus().run(setKeyValues, { keys: values }));
    const smooth = () => trackOf("a", "transform.x").keys[1]!.smooth;
    await run(bus().run(setEase, { changes: [{ key: refB, smooth: true }] }));
    expect(smooth()).toBe(true);
    await run(bus().run(setEase, { changes: [{ key: refB, ease: "ease" }] }));
    expect(smooth()).toBeUndefined();
  });

  /** Pulls a handle of a key as the graph does, saves it, and says whether `kept` is still smooth. */
  const pulled = async (ref: KeyRef, side: number, dx: number, dy: number, kept = ref) => {
    const owner = kernel.modules.require(animationRef).owner(doc(), "a")!;
    const track = trackOf("a", "transform.x");
    const field = owner.fields.find(({ path }) => path === "transform.x")!;
    const source = { id: "a:x", owner, path: field.path, field, track, slot: 0, primary: true };
    const scene: GripScene = {
      curves: withScales([source], 300, GRAPH_VIEWS.value, FIT),
      pxPerSecond: 100,
      scrollLeft: 0,
      width: 900,
      height: 300,
      selection: new Set([refId(ref)]),
    };
    const move = { x: 0, y: 0, dx, dy, shift: false, snap: { targets: [], fps: 30 } };
    const edit = pullHandle(handleSpots(scene)[side]!, scene, move);
    const changes = [...edit.eases].map(([id, ease]) => ({ key: parseRef(id)!, ease }));
    await run(bus().run(setEase, { changes }));
    const after = trackOf("a", "transform.x");
    const i = after.keys.findIndex(({ id }) => id === kept.keyId);
    kernel.history.undo();
    return { smooth: after.keys[i]!.smooth, inLine: inLine(owner, after, i) };
  };

  it("keeps a key smooth when a pull brings out its other handle, which was off", async () => {
    // The far handle's reach: past two thirds it leaves the one that comes out less room.
    for (const reach of [0.42, 0.9, 0.998]) {
      const eases = [
        { key: refA, ease: { kind: "bezier" as const, x1: reach, y1: 0, x2: 1, y2: 1 } },
        {
          key: refB,
          ease: { kind: "bezier" as const, x1: 0, y1: 0, x2: 1 - reach, y2: 1 },
          smooth: true,
        },
      ];
      await run(bus().run(setEase, { changes: eases }));
      for (const side of [0, 1]) {
        const still = { smooth: true, inLine: true };
        expect(await pulled(refB, side, 13, 37), `${side}, ${reach}`).toEqual(still);
      }
    }
  });

  it("keeps a key added on a curve smooth when its handles are pulled", async () => {
    await run(bus().run(setEase, { changes: [{ key: refA, ease: "ease" }] }));
    const place = { ownerId: "a", path: "transform.x" };
    const still = { smooth: true, inLine: true };
    // Cut, a curve's handles have more decimals than they are saved with once pulled.
    for (const at of [3.17, 3.29, 3.37, 3.61, 3.77]) {
      const { key } = await run(bus().run(setKey, { ...place, at: at * S }));
      const added = { ...place, keyId: key };
      for (const dy of [-90, -37, 11, 53]) {
        expect(await pulled(added, 0, dy / 10, dy), `left at ${at}, ${dy}`).toEqual(still);
        expect(await pulled(added, 1, dy / 10, dy), `right at ${at}, ${dy}`).toEqual(still);
        // The far handle of its segment, which writes the near one with fewer decimals too.
        expect(await pulled(refA, 0, dy / 10, dy, added), `far at ${at}, ${dy}`).toEqual(still);
      }
      kernel.history.undo();
    }
  });

  it("refuses a value curve on a color", async () => {
    const at = { ownerId: "plain", path: "glow.color" };
    const { key } = await run(bus().run(setKey, { ...at, at: 2 * S, value: "#ff8800" }));
    const ease = { kind: "value", x1: 0.3, v1: 5, x2: 0.7, v2: 0 } as const;
    expect(
      await code(bus().run(setEase, { changes: [{ key: { ...at, keyId: key }, ease }] })),
    ).toBe("animation.invalid_value");
  });
});

describe("keyframe.easeKeys", () => {
  const k = (keyId: string) => ({ ownerId: "a", path: "transform.x", keyId });
  const curves = () => trackOf("a", "transform.x").keys.map((key) => key.ease);
  const past = () => kernel.history.getSnapshot().past.length;

  it("eases both sides of a middle key, and one side of the ends", async () => {
    const into = { kind: "bezier", x1: 0.3333, y1: 0.3333, x2: 0.58, y2: 1 };
    const outOf = { kind: "bezier", x1: 0.42, y1: 0, x2: 0.6667, y2: 0.6667 };
    // Named twice, it counts once.
    expect(await run(bus().run(easeKeys, { keys: [k("k2"), k("k2")] }))).toEqual({ eased: 2 });
    // The last key's own curve goes along with the one before it.
    expect(curves()).toEqual([into, outOf, outOf]);
    // Eased already: no undo step.
    expect(await run(bus().run(easeKeys, { keys: [k("k2")] }))).toEqual({ eased: 2 });
    expect(past()).toBe(1);
    kernel.history.undo();
    expect(curves()).toEqual([undefined, undefined, undefined]);
    expect(await run(bus().run(easeKeys, { keys: [k("k1")] }))).toEqual({ eased: 1 });
    expect(curves()).toEqual([outOf, undefined, undefined]);
    kernel.history.undo();
    expect(await run(bus().run(easeKeys, { keys: [k("k3")] }))).toEqual({ eased: 1 });
    // Picked, it also starts softly: with the arrival eased, that is the preset Ease.
    expect(curves()).toEqual([undefined, into, presetEase("ease")]);
  });

  it("gives exactly the preset Ease between two eased neighbors", async () => {
    await run(bus().run(easeKeys, { keys: [k("k2"), k("k1")] }));
    expect(presetOf(curves()[0])).toBe("ease");
  });

  it("leaves a hold that isn't one of the keys, and replaces its own", async () => {
    await run(bus().run(setEase, { changes: [{ key: k("k1"), ease: "hold" }] }));
    expect(await run(bus().run(easeKeys, { keys: [k("k2")] }))).toEqual({ eased: 1 });
    expect(presetOf(curves()[0])).toBe("hold");
    await run(bus().run(easeKeys, { keys: [k("k1"), k("k2")] }));
    expect(presetOf(curves()[0])).toBe("ease");
  });

  it("keeps a key smooth only while its handles are in line", async () => {
    const smooth = () => trackOf("a", "transform.x").keys[1]!.smooth;
    // Ease out leaves the key at full speed: its first handle sits on the key.
    await run(bus().run(setEase, { changes: [{ key: k("k2"), ease: "out", smooth: true }] }));
    await run(bus().run(easeKeys, { keys: [k("k2")], side: "in" }));
    expect(smooth()).toBeUndefined();
    kernel.history.undo();
    await run(bus().run(easeKeys, { keys: [k("k2")] }));
    expect(smooth()).toBe(true);
  });

  it("keeps smooth beside a replaced hold when the handles are in line", async () => {
    const changes = [
      { key: k("k1"), ease: "hold" },
      { key: k("k2"), smooth: true },
    ];
    await run(bus().run(setEase, { changes }));
    // The hold becomes an even way with a soft start, as fast into k2 as the straight one after it.
    await run(bus().run(easeKeys, { keys: [k("k1")], side: "out" }));
    expect(trackOf("a", "transform.x").keys[1]!.smooth).toBe(true);
  });

  it("never sends time back beside a handle a cut left past its key", async () => {
    const ease = { kind: "bezier", x1: 1, y1: 0, x2: 0, y2: 1 } as const;
    await run(bus().run(setEase, { changes: [{ key: k("k1"), ease }] }));
    // Clip a starts at 2s: content 1.75s, three quarters of the way.
    const { key } = await run(
      bus().run(setKey, { ownerId: "a", path: "transform.x", at: 3.75 * S }),
    );
    expect(curves()[0]).toMatchObject({ kind: "bezier", x1: expect.toSatisfy((x) => x > 1) });
    await run(bus().run(easeKeys, { keys: [k(key)], side: "in", amount: 1 }));
    expect(keyEase.safeParse(curves()[0]).success).toBe(true);
  });

  it("eases two equal values with a plain curve", async () => {
    await run(bus().run(setKeyValues, { keys: [{ ...k("k2"), value: 10 }] }));
    await run(bus().run(easeKeys, { keys: [k("k1")] }));
    expect(curves()[0]).toMatchObject({ kind: "bezier", x1: 0.42, y1: 0 });
    // A curve that leaves and comes back keeps its other side, until both are level.
    const ease = { kind: "value", x1: 0.3, v1: 5, x2: 0.7, v2: 5 } as const;
    await run(bus().run(setEase, { changes: [{ key: k("k1"), ease }] }));
    await run(bus().run(easeKeys, { keys: [k("k1")] }));
    expect(curves()[0]).toEqual({ ...ease, x1: 0.42, v1: 0 });
    await run(bus().run(easeKeys, { keys: [k("k2")], side: "in" }));
    expect(presetOf(curves()[0])).toBe("ease");
  });

  it("fails with keyframe.nothing_to_ease and changes nothing", async () => {
    const lonely = { ownerId: "only", path: "transform.x", keyId: "o" };
    const jump = { ownerId: "jumps", path: "transform.flip", keyId: "j1" };
    for (const keys of [[lonely], [jump], [lonely, jump]]) {
      expect(await code(bus().run(easeKeys, { keys }))).toBe("keyframe.nothing_to_ease");
    }
    const gone = await code(bus().run(easeKeys, { keys: [k("k1"), k("gone")] }));
    expect(gone).toBe("animation.key_not_found");
    expect(curves()).toEqual([undefined, undefined, undefined]);
    expect(past()).toBe(0);
  });
});

describe("keyframe.toPoints", () => {
  it("turns a bounce into points that play the same", async () => {
    const { ref, values } = await eased("bounce");
    const before = trackOf(ref.ownerId, ref.path);
    const played = values();
    const { keys: made } = await run(bus().run(toPoints, { keys: [ref] }));
    const { keys: now } = trackOf(ref.ownerId, ref.path);
    expect(now.slice(1, -1).map(({ id }) => id)).toEqual(made.map(({ keyId }) => keyId));
    expect(now.map(({ value }) => value)).toEqual([0, 100, 75, 100, 93.75, 100, 98.4375, 100]);
    // Its touches are corners.
    expect(now.map(({ smooth }) => smooth === true)).toEqual([0, 0, 1, 0, 1, 0, 1, 0].map(Boolean));
    expect(furthest(values(), played)).toBeLessThan(0.5);
    kernel.history.undo();
    expect(trackOf(ref.ownerId, ref.path)).toEqual(before);
  });

  it("turns an elastic into points close to it", async () => {
    const { ref, values } = await eased("elastic");
    const played = values();
    const { keys: made } = await run(bus().run(toPoints, { keys: [ref] }));
    expect(made.length).toBeGreaterThan(2);
    expect(furthest(values(), played)).toBeLessThan(12);
  });

  it("changes nothing when a segment is neither", async () => {
    const { ref } = await eased("ease");
    const before = trackOf(ref.ownerId, ref.path);
    expect(await code(bus().run(toPoints, { keys: [ref] }))).toBe("keyframe.nothing_to_split");
    expect(trackOf(ref.ownerId, ref.path)).toBe(before);
  });
});

describe("keyframe.setLoop", () => {
  const x = { ownerId: "a", path: "transform.x" };

  it("sets what happens before and after, and leaves the side not given", async () => {
    await run(bus().run(setLoop, { ...x, after: "loop" }));
    expect(await run(bus().run(setLoop, { ...x, before: "offset" }))).toEqual({
      before: "offset",
      after: "loop",
    });
    expect(trackOf("a", "transform.x")).toMatchObject({ before: "offset", after: "loop" });
    await run(bus().run(setLoop, { ...x, after: "hold" }));
    expect(trackOf("a", "transform.x").before).toBe("offset");
    expect(trackOf("a", "transform.x")).not.toHaveProperty("after");

    expect(await code(bus().run(setLoop, x))).toBe("animation.invalid_value");
    // A path from an agent finds only tracks, never what every object has.
    expect(await code(bus().run(setLoop, { ...x, path: "constructor", after: "loop" }))).toBe(
      "animation.key_not_found",
    );
    const color = { ownerId: "plain", path: "glow.color" };
    await run(bus().run(setKey, { ...color, at: 2 * S }));
    expect(await code(bus().run(setLoop, { ...color, after: "offset" }))).toBe(
      "animation.invalid_value",
    );
  });
});

describe("keyframe.scale", () => {
  const eased = { kind: "bezier", x1: 0.1, y1: 0.2, x2: 0.3, y2: 0.4 } as const;
  const k = (keyId: string) => ({ ownerId: "a", path: "transform.x", keyId });

  it("reverses keys with a negative factor, mirroring their curves", async () => {
    await run(bus().run(setEase, { changes: [{ key: k("k1"), ease: eased }] }));
    // Clip a starts at 2s: content S is timeline 3s. Flipping k1 and k2 around 3s swaps their places.
    await run(bus().run(scaleKeys, { keys: [k("k1"), k("k2")], pivot: 3 * S, factor: -1 }));
    const after = trackOf("a", "transform.x").keys;
    expect(after.map((x) => x.t)).toEqual([0, S, 3 * S]);
    expect(after.map((x) => x.id)).toEqual(["k2", "k1", "k3"]);
    expect(after[0]!.ease).toEqual(mirrorEase(eased));
    expect(after[1]!.ease).toBeUndefined();
  });

  it("keeps each key's own mirrored ease when the picked keys are not side by side", async () => {
    await run(bus().run(setEase, { changes: [{ key: k("k1"), ease: eased }] }));
    // k1 and k3 flip around timeline 4s (content 2s) and swap places, k2 stays between them.
    await run(bus().run(scaleKeys, { keys: [k("k1"), k("k3")], pivot: 4 * S, factor: -1 }));
    const after = trackOf("a", "transform.x").keys;
    expect(after.map((x) => x.id)).toEqual(["k3", "k2", "k1"]);
    expect(after[2]!.ease).toEqual(mirrorEase(eased));
    expect(after[0]!.ease).toBeUndefined();
  });

  it("a flipped key keeps its curve to the key after it", async () => {
    // Taller than any preset, so it keeps its size: the value goes 10 up to k3 before, and 20 after.
    const tall = { kind: "bezier", x1: 0.25, y1: 3.25, x2: 0.75, y2: 0.75 } as const;
    const onward = { kind: "bezier", x1: 0.25, y1: 1.75, x2: 0.75, y2: 0.75 };
    const changes = [
      { key: k("k1"), ease: eased },
      { key: k("k2"), ease: tall },
    ];
    await run(bus().run(setEase, { changes }));
    await run(bus().run(scaleKeys, { keys: [k("k1"), k("k2")], pivot: 3.5 * S, factor: -1 }));
    const after = trackOf("a", "transform.x").keys;
    expect(after.map((x) => x.id)).toEqual(["k2", "k1", "k3"]);
    expect(after[0]!.ease).toEqual(mirrorEase(eased));
    expect(after[1]!.ease).toEqual(onward);
    // Flipped past k3, no key follows them any more.
    kernel.history.undo();
    await run(bus().run(scaleKeys, { keys: [k("k1"), k("k2")], pivot: 5 * S, factor: -1 }));
    const past = trackOf("a", "transform.x").keys;
    expect(past.map((x) => x.id)).toEqual(["k3", "k2", "k1"]);
    expect(past[2]!.ease).toBeUndefined();
  });

  it("refuses a stretch that puts keys on one time", async () => {
    expect(
      await code(bus().run(scaleKeys, { keys: [k("k1"), k("k2")], pivot: 0, factor: 1e-9 })),
    ).toBe("animation.invalid_value");
  });
});

describe("keyframe.copy and paste", () => {
  const xKey = { ownerId: "a", path: "transform.x", keyId: "k1" };

  it("pastes onto matching paths at a time, and only those", async () => {
    await run(bus().run(copyKeys, { keys: [xKey] }));
    await run(bus().run(pasteKeys, { at: 5 * S, ownerIds: ["plain"] }));
    expect(trackOf("plain", "transform.x").keys).toHaveLength(1);
    expect(trackOf("plain", "transform.x").keys[0]!.t).toBe(3 * S);
    // A key named twice (or the same key of both halves of a split clip) is one key.
    expect(await run(bus().run(copyKeys, { keys: [xKey, xKey] }))).toEqual({ copied: 1 });
    await run(bus().run(pasteKeys, { at: 6 * S, ownerIds: ["plain"] }));
    expect(trackOf("plain", "transform.x").keys.map((k) => k.t)).toEqual([3 * S, 4 * S]);
    expect(await code(bus().run(pasteKeys, { at: 0, ownerIds: ["missing"] }))).toBe(
      "animation.owner_not_found",
    );
  });

  it("pastes a line's keys back on the same line, which the panel targets", async () => {
    const at = { ownerId: "line", path: "line.level" };
    const { key: keyId } = await run(bus().run(setKey, { ...at, at: S, value: -6 }));
    const selection = [{ ...at, keyId }];
    const ownerOf = (id: string) => kernel.modules.require(animationRef).owner(doc(), id);
    const targets = pasteTargets(doc(), ownerOf, [], selection, "all");
    expect(targets).toEqual(["line"]);
    await run(bus().run(copyKeys, { keys: selection }));
    await run(bus().run(pasteKeys, { at: 3 * S, ownerIds: targets }));
    expect((doc() as Lined).line!["line.level"]!.keys.map((k) => [k.t, k.value])).toEqual([
      [S, -6],
      [3 * S, -6],
    ]);
  });

  it("pastes one field's keys on another of the same kind, and refuses the rest", async () => {
    const paste = (path: string) => bus().run(pasteKeys, { at: 3 * S, ownerIds: ["plain"], path });
    await run(bus().run(copyKeys, { keys: [xKey, { ...xKey, keyId: "k2" }] }));
    const { pasted, keys } = await run(paste("transform.y"));
    expect(pasted).toBe(2);
    const { animation } = clipOf("plain");
    expect(Object.keys(animation!)).toEqual(["transform.y"]);
    expect(animation!["transform.y"]!.keys.map(({ t, value }) => [t, value])).toEqual([
      [S, 10],
      [2 * S, 20],
    ]);
    expect(keys).toEqual(
      animation!["transform.y"]!.keys.map(({ id }) => ({
        ownerId: "plain",
        path: "transform.y",
        keyId: id,
      })),
    );
    expect(await code(paste("glow.color"))).toBe("animation.invalid_value");
    const color = { ownerId: "a", path: "glow.color" };
    const { key: keyId } = await run(bus().run(setKey, { ...color, at: 3 * S }));
    await run(bus().run(copyKeys, { keys: [xKey, { ...color, keyId }] }));
    expect(await code(paste("transform.y"))).toBe("keyframe.many_fields");
    expect(clipOf("plain").animation).toEqual(animation);
  });

  it("fails with no target when no copied field is on the clip", async () => {
    await run(bus().run(copyKeys, { keys: [xKey] }));
    expect(await code(bus().run(pasteKeys, { at: 0, ownerIds: ["bare"] }))).toBe(
      "keyframe.no_target",
    );
  });

  it("keeps each actor's copy apart", async () => {
    await run(bus().run(copyKeys, { keys: [xKey] }));
    expect(api().clipboard.get("agent:other" as never)).toBeUndefined();
  });
});

describe("keyframe.duplicate", () => {
  it("duplicates keys on their own rows, naming the copies", async () => {
    // Both clips have a "k2", as the halves of a split clip do.
    const picked = ["a", "b"].map((ownerId) => ({ ownerId, path: "transform.x", keyId: "k2" }));
    const before = picked.map(({ ownerId }) => trackOf(ownerId, "transform.x"));
    const { keys } = await run(bus().run(duplicateKeys, { keys: picked, delta: S / 2 }));
    expect(keys.map(({ ownerId, path }) => [ownerId, path])).toEqual([
      ["a", "transform.x"],
      ["b", "transform.x"],
    ]);
    expect(keys.map(keyTime)).toEqual([2.5 * S, 2.5 * S]);
    expect(new Set(keys.map(({ keyId }) => keyId)).size).toBe(2);
    picked.forEach(({ ownerId }, i) => {
      const copies = trackOf(ownerId, "transform.x").keys;
      expect(copies).toEqual(expect.arrayContaining(before[i]!.keys));
      expect(copies).toHaveLength(before[i]!.keys.length + 1);
    });
    expect(api().clipboard.get(LOCAL_ACTOR)).toBeUndefined();
    kernel.history.undo();
    expect(picked.map(({ ownerId }) => trackOf(ownerId, "transform.x"))).toEqual(before);
    // Within half a frame a copy would take its own key's place.
    for (const delta of [0, 10_000]) {
      expect(await code(bus().run(duplicateKeys, { keys: picked, delta }))).toBe(
        "keyframe.same_place",
      );
    }
    expect(picked.map(({ ownerId }) => trackOf(ownerId, "transform.x"))).toEqual(before);
  });
});

describe("keyframe.change", () => {
  const k = (keyId: string) => ({ ownerId: "a", path: "transform.x", keyId });

  it("changes time, value and curve in one undo step", async () => {
    const before = trackOf("a", "transform.x");
    // Far past the values it goes between, and stored as given all the same.
    const ease = { kind: "bezier", x1: 0.3, y1: 3, x2: 0.6, y2: 0.5 } as const;
    // k2 lands on k3, which goes away though its curve was asked for too.
    const input = {
      keys: [k("k2")],
      delta: S,
      value: 70,
      ease,
      easeKeys: [k("k1"), k("k3")],
    };
    const gone = { ...input, easeKeys: [k("k1"), k("gone")] };
    expect(await code(bus().run(changeKeys, gone))).toBe("animation.key_not_found");
    expect(await run(bus().run(changeKeys, input))).toEqual({ changed: 3 });
    const after = trackOf("a", "transform.x").keys;
    expect(after.map(({ id, t, value }) => [id, t, value])).toEqual([
      ["k1", S, 10],
      ["k2", 3 * S, 70],
    ]);
    expect(after[0]!.ease).toEqual(ease);
    kernel.history.undo();
    expect(trackOf("a", "transform.x")).toEqual(before);
    expect(kernel.history.getSnapshot().past).toHaveLength(0);
  });

  it("a drag of several values and curves saves them all in one undo step", async () => {
    const before = trackOf("a", "transform.x");
    const [first, second] = [k("k1"), k("k2")];
    const edit: GraphEdit = {
      keys: [first, second],
      delta: 0,
      values: new Map([
        [refId(first), 25],
        [refId(second), 45],
      ]),
      eases: new Map<string, KeyEase>([
        [refId(first), { kind: "hold", at: 0.5 }],
        [refId(second), { kind: "hold", at: 0.25 }],
      ]),
    };
    const ownerOf = (id: string) => kernel.modules.require(animationRef).owner(doc(), id);
    await saveEdit(bus(), ownerOf, edit);
    const [one, two] = trackOf("a", "transform.x").keys;
    expect(one).toMatchObject({ value: 25, ease: { kind: "hold", at: 0.5 } });
    expect(two).toMatchObject({ value: 45, ease: { kind: "hold", at: 0.25 } });
    kernel.history.undo();
    expect(trackOf("a", "transform.x")).toEqual(before);
    expect(kernel.history.getSnapshot().past).toHaveLength(0);
  });
});

describe("saving an edit of the graph", () => {
  it("a new value keeps the keys a drawn stroke left 1 µs away", async () => {
    const place = { ownerId: "a", path: "transform.x" };
    const points = [4, 6].map((at) => ({ at: at * S, value: -10 }));
    const spans = [{ from: 4 * S, to: 6 * S, points }];
    const { keyIds } = await run(bus().run(writeKeySpan, { ...place, spans }));
    const before = trackOf("a", "transform.x");
    const refs = keyIds.map((keyId) => ({ ...place, keyId }));
    const ownerOf = (id: string) => kernel.modules.require(animationRef).owner(doc(), id);
    const values = new Map(refs.map((ref) => [refId(ref), -9]));
    // Alone, and with a curve as a corner gives them.
    for (const eases of [
      new Map<string, KeyEase>(),
      new Map<string, KeyEase>([[refId(refs[0]!), { kind: "hold", at: 0.5 }]]),
    ]) {
      const edit: GraphEdit = { keys: refs, delta: 0, values, eases };
      const [shown] = previewEdit(
        [{ owner: ownerOf("a")!, path: place.path, track: before }],
        edit,
      );
      await saveEdit(bus(), ownerOf, edit);
      const after = trackOf("a", "transform.x");
      const wanted = before.keys.map(({ id, t, value }) => [
        id,
        t,
        keyIds.includes(id) ? -9 : value,
      ]);
      expect(after.keys.map(({ id, t, value }) => [id, t, value])).toEqual(wanted);
      expect(shown!.track).toEqual(after);
      kernel.history.undo();
      expect(trackOf("a", "transform.x")).toEqual(before);
    }
  });

  const place = { ownerId: "a", path: "transform.x" };
  const at = (keyId: string) => ({ ...place, keyId });
  const track = () => trackOf("a", "transform.x");
  const owner = () => kernel.modules.require(animationRef).owner(doc(), "a")!;
  const [k1, k2, k3] = [at("k1"), at("k2"), at("k3")];
  /** One key: whether it is smooth and in line, and how fast the value goes through it. */
  const through = (keyId: string) => {
    const i = track().keys.findIndex(({ id }) => id === keyId);
    const smooth = track().keys[i]!.smooth ?? false;
    return {
      smooth,
      inLine: inLine(owner(), track(), i),
      side: sideHandle(owner(), track(), i, "in")!,
    };
  };
  const setValue = (key: KeyRef, value: number) =>
    run(bus().run(setKeyValues, { keys: [{ ...key, value }] }));
  /** Ease from 0 to 100 in 2 s, with a point added in the middle. */
  const pointOnEase = async () => {
    await run(bus().run(removeKeys, { keys: [k2] }));
    await setValue(k1, 0);
    await setValue(k3, 100);
    await run(bus().run(setEase, { changes: [{ key: k1, ease: "ease" }] }));
    return at((await run(bus().run(setKey, { ...place, at: 4 * S }))).key);
  };

  it("a point stays smooth when it moves, and shows the same while it is dragged", async () => {
    const point = await pointOnEase();
    const before = track();
    const outer = () => {
      const [a, b] = track().keys.map((key) => segmentHandles(key.ease, 1));
      return [a!.out, b!.in];
    };
    const own = outer();
    const values = new Map([[refId(point), 90]]);
    const edit: GraphEdit = { keys: [point], delta: 0, values, eases: new Map() };
    const [shown] = previewEdit([{ owner: owner(), path: place.path, track: before }], edit);
    await setValue(point, 90);
    expect(shown!.track).toEqual(track());
    expect(through(point.keyId)).toMatchObject({ smooth: true, inLine: true });
    expect(outer()).toEqual(own);
    kernel.history.undo();
    expect(track()).toEqual(before);
    const edits = [
      () => run(bus().run(setKey, { ...place, at: 4 * S, value: 90 })),
      () => run(bus().run(moveKeys, { keys: [point], delta: 0.4 * S })),
    ];
    for (const [i, edit] of edits.entries()) {
      await edit();
      expect(through(point.keyId), `${i}`).toMatchObject({ smooth: true, inLine: true });
      kernel.history.undo();
    }
  });

  it("a smooth neighbor of a moved key keeps its far side", async () => {
    const point = await pointOnEase();
    const [far] = track().keys;
    const { speed } = through(point.keyId).side;
    await setValue(k3, 300);
    expect(track().keys[0]).toEqual(far);
    expect(through(point.keyId)).toMatchObject({ smooth: true, inLine: true });
    expect(through(point.keyId).side.speed).toBe(speed);
  });

  it("a key beside a hold can't stay smooth", async () => {
    const changes = [
      { key: k1, ease: "hold" },
      { key: k2, smooth: true },
    ];
    await run(bus().run(setEase, { changes }));
    await setValue(k2, 90);
    expect(through("k2").smooth).toBe(false);
  });

  it("Smooth brings the two sides of a key in line", async () => {
    await setValue(k1, 0);
    await setValue(k2, 90);
    await setValue(k3, 100);
    const ownerOf = (id: string) => kernel.modules.require(animationRef).owner(doc(), id);
    await run(bus().run(setEase, { changes: smoothChanges(ownerOf, [k2], true) }));
    expect(through("k2")).toMatchObject({ smooth: true, inLine: true });
    expect(through("k2").side.speed).toBeCloseTo(18, 1);
    // The far ends move as the straight lines did.
    expect(sideHandle(owner(), track(), 0, "out")!.speed).toBeCloseTo(90, 1);
    expect(sideHandle(owner(), track(), 2, "in")!.speed).toBeCloseTo(10, 1);
  });

  /** The furthest the line's value goes, over 15 s and at each µs around `near`. */
  const reached = (near: number) => {
    const line = (doc() as Lined).line!["line.level"]!;
    const times = Array.from({ length: 1501 }, (_, i) => (i * S) / 100);
    const values = [...times, near - 1, near, near + 1].map((t) => Number(trackValue(line, t)));
    return [Math.min(...values), Math.max(...values)];
  };
  const onLine = async (points: readonly [at: number, value: number][]) => {
    const line = { ownerId: "line", path: "line.level" };
    const made: KeyRef[] = [];
    for (const [at, value] of points) {
      const { key } = await run(bus().run(setKey, { ...line, at, value, ease: "linear" }));
      made.push({ ...line, keyId: key });
    }
    return made;
  };
  const smooth = (keys: readonly KeyRef[]) =>
    run(bus().run(setEase, { changes: keys.map((key) => ({ key, smooth: true })) }));

  it("a smooth key's neighbor dragged far away leaves the value between its keys", async () => {
    const [, middle, last] = await onLine([
      [0, 0],
      [S, 50],
      [2 * S, 100],
    ]);
    await smooth([middle!]);
    await run(bus().run(moveKeys, { keys: [last!], delta: 13 * S }));
    const [low, high] = reached(15 * S);
    expect(low).toBeGreaterThanOrEqual(0);
    expect(high).toBeLessThan(100.01);
  });

  it("two smooth keys 1 µs apart, duplicated, leave the value between their keys", async () => {
    const line = { ownerId: "line", path: "line.level" };
    const points = [
      { at: S, value: 0 },
      { at: S + 1, value: 100 },
    ];
    const spans = [{ from: S, to: S + 1, points }];
    const { keyIds, edgeKeyIds } = await run(bus().run(writeKeySpan, { ...line, spans }));
    const [pair, edges] = [keyIds, edgeKeyIds].map((ids) =>
      ids.map((keyId) => ({ ...line, keyId })),
    ) as [KeyRef[], KeyRef[]];
    await run(bus().run(removeKeys, { keys: edges }));
    await smooth(pair);
    await run(bus().run(duplicateKeys, { keys: pair, delta: 7 * S }));
    const [low, high] = reached(8 * S);
    expect(low).toBeGreaterThan(-0.01);
    expect(high).toBeLessThan(100.01);
  });

  it("a smooth key stays round when a neighbor comes back the other way", async () => {
    const line = { ownerId: "line", path: "line.level" };
    const round = (at: number, side: KeySide) => {
      const lineOf = kernel.modules.require(animationRef).owner(doc(), "line")!;
      const now = lineOf.animation["line.level"]!;
      const i = now.keys.findIndex(({ t }) => t === at);
      expect(now.keys[i]!.smooth).toBe(true);
      expect(inLine(lineOf, now, i)).toBe(true);
      expect(sideHandle(lineOf, now, i, side)!.reach).toBeGreaterThan(0.1);
    };
    // Added past both ends.
    const ends = await onLine([
      [2 * S, 0],
      [3 * S, 50],
    ]);
    await smooth(ends);
    await onLine([[4 * S, 0]]);
    await run(bus().run(setKey, { ...line, at: S, value: 50 }));
    round(2 * S, "in");
    round(3 * S, "out");
    // Moved, where Ease in meets Ease out: both handles of the middle key are off.
    await run(bus().run(clearKeys, { ownerId: "line", paths: ["line.level"], at: 0 }));
    const [first, middle, last] = await onLine([
      [0, 0],
      [S, 50],
      [2 * S, 100],
    ]);
    const changes = [
      { key: first!, ease: "in" },
      { key: middle!, ease: "out" },
    ];
    await run(bus().run(setEase, { changes }));
    await smooth([middle!]);
    await setValue(last!, 0);
    round(S, "out");
  });
});

describe("a plain object as a value", () => {
  it("keys, moves, copies and pastes a plain object", async () => {
    const [small, big, odd] = [
      { size: 10, points: [0, 2] },
      { size: 20, points: [4, 6] },
      { size: 30, points: [1, 1] },
    ];
    const at = { ownerId: "plain", path: "glow.shape" };
    const ease = { kind: "linear" } as const;
    const { key: k1 } = await run(bus().run(setKey, { ...at, at: 2 * S, value: small, ease }));
    const { key: k2 } = await run(bus().run(setKey, { ...at, at: 4 * S, value: big }));
    expect(glowOf(animatedClip(clipOf("plain"), 3 * S))!.shape).toEqual({
      size: 15,
      points: [2, 4],
    });
    expect(await code(bus().run(setKey, { ...at, at: 5 * S, value: { size: 999 } }))).toBe(
      "animation.invalid_value",
    );
    const second = { ...at, keyId: k2 };
    expect(await code(bus().run(setKeyValues, { keys: [{ ...second, offset: 1 }] }))).toBe(
      "animation.invalid_value",
    );
    // Named twice: the last value counts.
    const twice = [
      { ...second, value: small },
      { ...second, value: odd },
    ];
    await run(bus().run(moveKeys, { keys: twice, delta: S }));
    expect(trackOf("plain", "glow.shape").keys.map(({ t, value }) => [t, value])).toEqual([
      [0, small],
      [3 * S, odd],
    ]);
    await run(bus().run(copyKeys, { keys: [{ ...at, keyId: k1 }, second] }));
    await run(bus().run(pasteKeys, { at: 2 * S, ownerIds: ["a"] }));
    expect(trackOf("a", "glow.shape")).toMatchObject({
      blend: "mix",
      keys: [
        { t: 0, value: small },
        { t: 3 * S, value: odd },
      ],
    });
  });
});

describe("keys on a sound", () => {
  it("keys volume on an audio clip, leaving the rest of the sound as it is", async () => {
    await run(bus().run(setKey, { ownerId: "snd", path: "sound.volumeDb", at: S, value: -6 }));
    const sound = soundOf(animatedClip(clipOf("snd"), S));
    expect(sound.volumeDb).toBe(-6);
    expect(sound.pan).toBe(0);
    expect(sound.eq.bands).toHaveLength(6);
    expect(clipOf("snd").sound).toBeUndefined();
  });

  it("doesn't offer sound keys on a picture clip", async () => {
    expect(await code(bus().run(setKey, { ownerId: "plain", path: "sound.pan", at: 0 }))).toBe(
      "animation.not_keyable",
    );
  });

  it("doesn't offer sound keys on a composition placed in a track", async () => {
    expect(
      await code(bus().run(setKey, { ownerId: "placed", path: "sound.volumeDb", at: 0 })),
    ).toBe("animation.not_keyable");
  });

  it("refuses a static value for a keyed one, and takes the others", async () => {
    await run(bus().run(setKey, { ownerId: "snd", path: "sound.volumeDb", at: S, value: -6 }));
    expect(await code(bus().run(setSound, { clipIds: ["snd"], patch: { volumeDb: -3 } }))).toBe(
      "audio.animated",
    );
    await run(bus().run(setSound, { clipIds: ["snd"], patch: { pan: 0.5 } }));
    expect(clipOf("snd").sound?.pan).toBe(0.5);
    expect(clipOf("snd").sound?.volumeDb).toBe(0);
  });

  it("keeps the last value as the static one, and reset drops the keys in one step", async () => {
    const { key } = await run(
      bus().run(setKey, { ownerId: "snd", path: "sound.volumeDb", at: S, value: -6 }),
    );
    await run(
      bus().run(removeKeys, { keys: [{ ownerId: "snd", path: "sound.volumeDb", keyId: key }] }),
    );
    expect(clipOf("snd").animation).toBeUndefined();
    expect(clipOf("snd").sound?.volumeDb).toBe(-6);
    await run(bus().run(setKey, { ownerId: "snd", path: "sound.pan", at: S, value: 0.5 }));
    await run(bus().run(resetSound, { clipIds: ["snd"] }));
    expect(clipOf("snd").animation).toBeUndefined();
    expect(clipOf("snd").sound).toBeUndefined();
    kernel.history.undo();
    expect(clipOf("snd").animation).toHaveProperty(["sound.pan"]);
    expect(clipOf("snd").sound?.volumeDb).toBe(-6);
  });

  const line = { ownerId: "snd", path: "sound.volumeDb" };

  it("writes a stroke over a span in one step, the clip outside it playing as before", async () => {
    const level = (at: number) => soundOf(animatedClip(clipOf("snd"), at)).volumeDb;
    const outside = [0, S, 2 * S - 1, 3 * S + 1, 5 * S];
    const stroke = (from: number, to: number) =>
      bus().run(writeKeySpan, {
        ...line,
        spans: [
          {
            from,
            to,
            points: [
              { at: from, value: -20 },
              { at: to, value: -10 },
            ],
          },
        ],
      });
    // No keys: the clip holds its static level outside the stroke.
    await run(bus().run(setSound, { clipIds: ["snd"], patch: { volumeDb: -6 } }));
    await run(stroke(2 * S, 3 * S));
    outside.forEach((at) => expect(level(at)).toBeCloseTo(-6, 6));
    expect(level(2.5 * S)).toBeCloseTo(-15, 6);
    kernel.history.undo();
    expect(clipOf("snd").animation).toBeUndefined();
    expect(clipOf("snd").sound?.volumeDb).toBe(-6);
    // Eased keys around it: the ramps into the stroke keep their shape.
    const ease = { kind: "bezier", x1: 0.4, y1: 0, x2: 1, y2: 1 } as const;
    await run(
      bus().run(setKey, { ownerId: "snd", path: "sound.volumeDb", at: S, value: -6, ease }),
    );
    await run(bus().run(setKey, { ownerId: "snd", path: "sound.volumeDb", at: 5 * S, value: -30 }));
    const before = outside.map(level);
    await run(stroke(2 * S, 3 * S));
    outside.forEach((at, i) => expect(level(at)).toBeCloseTo(before[i]!, 6));
    expect(level(2.5 * S)).toBeCloseTo(-15, 6);
  });

  it("writes several spans as one step and says which keys it made", async () => {
    await run(bus().run(setKey, { ...line, at: 5 * S, value: -6 }));
    const { key } = await run(bus().run(setKey, { ...line, at: 1.5 * S, value: -6 }));
    const old = trackOf("snd", "sound.volumeDb");
    const flat = (from: number, to: number, value: number) => ({
      from,
      to,
      points: [
        { at: from, value },
        { at: to, value },
      ],
    });
    // The second starts where the first ends, and its point there wins.
    const made = await run(
      bus().run(writeKeySpan, {
        ...line,
        spans: [flat(S, 2 * S, -20), flat(2 * S, 3 * S, -30), flat(4 * S, 4.5 * S, -40)],
      }),
    );
    const { keys } = trackOf("snd", "sound.volumeDb");
    const at = (ids: readonly string[]) =>
      keys.filter(({ id }) => ids.includes(id)).map(({ t, value }) => [t, value]);
    expect(keys.some(({ id }) => id === key)).toBe(false);
    // The hold key before the second span lies inside the first, so it is no edge.
    expect(at(made.keyIds)).toEqual([
      [S, -20],
      [2 * S - 1, -20],
      [2 * S, -30],
      [3 * S, -30],
      [4 * S, -40],
      [4.5 * S, -40],
    ]);
    expect(at(made.edgeKeyIds)).toEqual(
      [S - 1, 3 * S + 1, 4 * S - 1, 4.5 * S + 1].map((t) => [t, -6]),
    );
    kernel.history.undo();
    expect(trackOf("snd", "sound.volumeDb")).toEqual(old);
    // One span that can't be written, and none is.
    const outside = { ...line, spans: [flat(S, 2 * S, -20), flat(3 * S, 7 * S, -20)] };
    expect(await code(bus().run(writeKeySpan, outside))).toBe("keyframe.invalid_span");
    expect(trackOf("snd", "sound.volumeDb")).toEqual(old);
  });

  it("takes a stroke that ends exactly at the clip's end", async () => {
    const points = [
      { at: 5 * S, value: -20 },
      { at: 6 * S, value: -10 },
    ];
    const made = await run(
      bus().run(writeKeySpan, { ...line, spans: [{ from: 5 * S, to: 6 * S, points }] }),
    );
    expect(made.keyIds).toHaveLength(2);
    expect(trackOf("snd", "sound.volumeDb").keys.find((k) => k.t === 6 * S)?.value).toBe(-10);
  });
});
