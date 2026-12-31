/** A card's turn, tilt and depth in the document: saved, undone, split, frozen and resized. */
import { beforeEach, expect, it } from "vitest";
import { Film } from "lucide-react";
import { createKernel, defineModule, defineModuleRef, type Kernel } from "@/core";
import { animationModule } from "@/modules/animation";
import { compositionModule, setSettings } from "@/modules/composition";
import { junctionModule } from "@/modules/junction";
import { defineElement, elementModule, elements, setProps, sharedGroups } from "@/modules/element";
import {
  createProjectModule,
  placedClip,
  projectRef,
  viewerDistance,
  seedProject,
  type Clip,
} from "@/modules/project";
import { freezeFrame } from "@/modules/speed";
import { splitAt, timelineModule } from "@/modules/timeline";
import { transformGroup } from "@/modules/transform";
import { spaceModule } from "./index";

const S = 1_000_000;

const fixtures = defineModule({
  ref: defineModuleRef<Record<string, never>>("space-test-fixtures"),
  name: "fixtures",
  tier: "feature",
  requires: ["element"],
  commands: [],
  mcpTools: [],
  setup({ contribute }) {
    contribute(
      elements,
      defineElement({
        kind: "text",
        name: "Text",
        source: "none",
        tracks: ["video"],
        supports: { transform: true, space: true },
        properties: {},
        defaults: () => ({}),
        picture: { fit: "none", size: () => ({ width: 400, height: 200 }) },
        display: () => ({ icon: Film, color: "clip-video", label: "Text", body: "none" }),
      }),
    );
    contribute(sharedGroups, transformGroup);
    return { api: {} };
  },
});

const stub = (id: string, api: object = {}) =>
  defineModule({
    ref: defineModuleRef<object>(id),
    name: id,
    tier: "feature",
    commands: [],
    mcpTools: [],
    setup: () => ({ api }),
  });

let kernel: Kernel;
const store = () => kernel.modules.require(projectRef).store;
const clip = (): Clip => store().getState().clips.a!;
const run: Kernel["bus"]["run"] = async (command, input) => {
  const result = await kernel.bus.run(command, input);
  if (!result.ok) throw new Error(result.error.message);
  return result;
};
const set = (space: object) => run(setProps, { clipIds: ["a"], patch: { space } });

beforeEach(async () => {
  kernel = await createKernel();
  const track = { name: "", muted: false, hidden: false };
  const statuses = await kernel.modules.loadAll([
    createProjectModule(
      seedProject({
        tracks: { v1: { ...track, id: "v1", kind: "video", clipIds: ["a"] } },
        clips: {
          a: {
            id: "a",
            trackId: "v1",
            kind: "text",
            start: 0,
            sourceIn: 0,
            duration: 4 * S,
            props: {},
          },
        },
      }),
    ),
    animationModule,
    elementModule,
    junctionModule,
    fixtures,
    { ...timelineModule, requires: [], setup: () => ({ api: {} }) } as never,
    { ...compositionModule, requires: [], setup: () => ({ api: {} }) } as never,
    ...["media", "preview", "fonts", "transform", "inspector"].map((id) => stub(id)),
    spaceModule,
  ]);
  expect(statuses.space).toBe("active");
});

it("sets a turn, leaves no trace at rest, and one undo brings it back", async () => {
  await set({ turn: 30 });
  expect(clip().space?.turn).toBe(30);
  await set({ turn: 0 });
  expect("space" in clip()).toBe(false);
  kernel.history.undo();
  expect(clip().space?.turn).toBe(30);
});

it("stores 270 as -90", async () => {
  await set({ turn: 270 });
  expect(clip().space?.turn).toBe(-90);
});

it("a split keeps the look at the cut", async () => {
  await set({ turn: 10, tilt: 20, depth: 300 });
  store().api.setState((s) => ({
    clips: {
      ...s.clips,
      a: {
        ...s.clips.a!,
        animation: {
          "space.turn": {
            blend: "number",
            shared: true,
            keys: [
              { id: "k1", t: 0, value: 0 },
              { id: "k2", t: 4 * S, value: 80 },
            ],
          },
        },
      },
    },
  }));
  const whole = placedClip(store().getState(), clip(), 2 * S).space;
  await run(splitAt, { at: 2 * S, clipIds: ["a"] });
  const right = Object.values(store().getState().clips).find((c) => c.start === 2 * S)!;
  expect(placedClip(store().getState(), right, 2 * S).space).toEqual(whole);
  expect(whole).toEqual({ turn: 40, tilt: 20, depth: 300 });
});

it("a freeze holds the look of its moment", async () => {
  await set({ turn: 10, tilt: 20, depth: 300 });
  // Only what plays a file can be frozen.
  store().api.setState((s) => ({
    media: { m: { id: "m", name: "a.mp4", path: "/a.mp4", kind: "video", size: 1 } },
    mediaOrder: ["m"],
    clips: { a: { ...s.clips.a!, mediaId: "m" } },
  }));
  await run(freezeFrame, { clipId: "a", at: 2 * S });
  const hold = Object.values(store().getState().clips).find((c) => c.speed?.rate === 0)!;
  expect(hold.space).toEqual({ turn: 10, tilt: 20, depth: 300 });
});

it("a resize scales depth and its keys, not the angles", async () => {
  await set({ turn: 30, depth: 200 });
  store().api.setState((s) => ({
    clips: {
      ...s.clips,
      a: {
        ...s.clips.a!,
        animation: {
          "space.depth": {
            blend: "number",
            shared: true,
            keys: [{ id: "k1", t: 0, value: 400 }],
          },
        },
      },
    },
  }));
  const id = Object.keys(store().getState().compositions)[0]!;
  const { format } = store().getState().compositions[id]!;
  expect([format.width, format.height]).toEqual([1080, 1920]);
  await run(setSettings, {
    compositionId: id,
    format: { ...format, width: 540, height: 960 },
    resize: "scale",
  });
  expect(clip().space).toEqual({ turn: 30, tilt: 0, depth: 100 });
  expect(clip().animation!["space.depth"]!.keys[0]!.value).toBe(200);
});

it("keeps a card as large as it looked when the aspect changes", async () => {
  await set({ depth: 200 });
  const id = Object.keys(store().getState().compositions)[0]!;
  const format = () => store().getState().compositions[id]!.format;
  const share = () => {
    const f = viewerDistance(format());
    return f / (f + clip().space!.depth);
  };
  await run(setSettings, { compositionId: id, format: { ...format(), width: 1920, height: 1080 } });
  const before = share();
  await run(setSettings, {
    compositionId: id,
    format: { ...format(), width: 1080, height: 1920 },
    resize: "scale",
  });
  expect(clip().space!.depth).toBeCloseTo(355.56, 2);
  expect(share()).toBeCloseTo(before, 10);
});
