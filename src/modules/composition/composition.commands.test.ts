import { beforeEach, describe, expect, it } from "vitest";
import { createKernel, LOCAL_ACTOR, type CommandDefinition, type Kernel } from "@/core";
import { animationModule } from "@/modules/animation";
import { elementModule } from "@/modules/element";
import { createFakeFontsModule } from "@/modules/fonts";
import { junctionModule } from "@/modules/junction";
import { createFakeMediaModule, mediaRef, removeMedia, type MediaProbe } from "@/modules/media";
import { previewModule } from "@/modules/preview";
import { solidModule } from "@/modules/solid";
import { transformModule } from "@/modules/transform";
import {
  IDENTITY_TRANSFORM,
  createProjectModule,
  orderedTracks,
  placementsOf,
  NO_FOLLOW,
  projectRef,
  type Clip,
  type ProjectState,
} from "@/modules/project";
import { splitAt, timelineModule, trimClip } from "@/modules/timeline";
import {
  createComposition,
  createFromMedia,
  deleteComposition,
  duplicateComposition,
  setMain,
  setSettings,
} from "./composition.commands";
import { compositionModule } from "./composition.module";
import { placeComposition } from "./composition.place.command";
import { makeUnique } from "./composition.unique.command";
import { groupClips } from "./composition.group.command";

const S = 1_000_000;
let kernel: Kernel;

const project = () => kernel.modules.require(projectRef);
const state = () => project().store.getState();
const view = () => project().view;

/* eslint-disable @typescript-eslint/no-explicit-any */
async function ok(command: CommandDefinition<any, any>, input: unknown, actor?: string) {
  const result = await kernel.bus.run(command, input as never, actor ? { actor } : {});
  if (!result.ok) throw new Error(`command failed: ${result.error.code} ${result.error.message}`);
  return result.value as { compositionId: string };
}

async function failure(command: CommandDefinition<any, any>, input: unknown) {
  const result = await kernel.bus.run(command, input as never);
  return result.ok ? null : result.error.code;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function write(recipe: (draft: ProjectState) => void) {
  const store = project().store as unknown as { produce(r: (d: ProjectState) => void): unknown };
  store.produce(recipe);
}

function text(id: string, trackId: string, start: number, extra: Partial<Clip> = {}): Clip {
  return { id, kind: "text", trackId, start, sourceIn: 0, duration: S, props: {}, ...extra };
}

/** A clip on the composition's first track. */
function addTo(compositionId: string, clip: Omit<Clip, "trackId">) {
  write((draft) => {
    const trackId = draft.compositions[compositionId]!.trackOrder[0]!;
    draft.clips[clip.id] = { ...clip, trackId };
    draft.tracks[trackId]!.clipIds.push(clip.id);
  });
}

const mask = {
  id: "m1",
  name: "Mask 1",
  color: "blue",
  mode: "add",
  opacity: 1,
  feather: 0,
  expansion: 0,
  x: 0,
  y: 0,
  rotation: 0,
  shape: { kind: "rectangle", width: 400, height: 200, roundness: 0 },
} as const;

beforeEach(async () => {
  kernel = await createKernel();
  const empty: ProjectState = {
    compositions: {},
    compositionOrder: [],
    mainCompositionId: null,
    media: { m: { id: "m", name: "a.mp4", path: "/a.mp4", kind: "video", size: 1 } },
    mediaOrder: ["m"],
    tracks: {},
    clips: {},
    bins: {},
    binOrder: [],
    solids: {},
    solidOrder: [],
    junctions: {},
    markers: {},
  };
  await kernel.modules.loadAll([
    createProjectModule(empty),
    animationModule,
    elementModule,
    junctionModule,
    createFakeMediaModule({ m: { status: "ready", duration: 10 * S, width: 8, height: 8 } }),
    createFakeFontsModule(),
    previewModule,
    timelineModule,
    compositionModule,
  ]);
});

describe("composition commands", () => {
  it("makes the first composition Main, with a video and an audio track, and opens it", async () => {
    const { compositionId } = await ok(createComposition, {});
    expect(state().mainCompositionId).toBe(compositionId);
    expect(orderedTracks(state(), compositionId).map((t) => t.kind)).toEqual(["video", "audio"]);
    expect(view().openFor(LOCAL_ACTOR)).toBe(compositionId);
  });

  it("moves an actor off a composition an undo removes", async () => {
    const main = await ok(createComposition, {});
    const other = await ok(createComposition, {});
    expect(view().openFor(LOCAL_ACTOR)).toBe(other.compositionId);
    kernel.history.undo(LOCAL_ACTOR);
    expect(state().compositions[other.compositionId]).toBeUndefined();
    expect(view().openFor(LOCAL_ACTOR)).toBe(main.compositionId);
  });

  it("refuses to delete Main while others exist, and empties the project with the last", async () => {
    const main = await ok(createComposition, {});
    const other = await ok(createComposition, {});
    expect(await failure(deleteComposition, main)).toBe("composition.main");
    await ok(deleteComposition, other);
    await ok(deleteComposition, main);
    expect(state().mainCompositionId).toBeNull();
    expect(state().tracks).toEqual({});
  });

  it("deletes and duplicates a composition's markers with it, and undo brings them back", async () => {
    const main = await ok(createComposition, {});
    const other = await ok(createComposition, {});
    const marker = (id: string, compositionId: string) =>
      ({ id, compositionId, time: S, note: id, color: "blue" }) as const;
    write((draft) => {
      draft.markers.a = marker("a", main.compositionId);
      draft.markers.b = marker("b", other.compositionId);
    });
    const copy = await ok(duplicateComposition, other);
    const copied = Object.values(state().markers).filter(
      (m) => m.compositionId === copy.compositionId,
    );
    expect(copied).toHaveLength(1);
    expect(copied[0]!.id).not.toBe("b");
    expect(copied[0]!.note).toBe("b");
    await ok(deleteComposition, other);
    expect(state().markers.b).toBeUndefined();
    expect(state().markers.a).toBeDefined();
    kernel.history.undo(LOCAL_ACTOR);
    expect(state().markers.b).toEqual(marker("b", other.compositionId));
  });

  it("frees media with the composition that used it", async () => {
    const { compositionId } = await ok(createComposition, {});
    await ok(createComposition, {});
    addTo(compositionId, {
      id: "v",
      kind: "media",
      mediaId: "m",
      start: 0,
      sourceIn: 0,
      duration: S,
      props: {},
    });
    expect(await failure(removeMedia, { mediaId: "m" })).toBe("media.in_use");
    await ok(setMain, { compositionId: state().compositionOrder[1]! });
    await ok(deleteComposition, { compositionId });
    expect(await failure(removeMedia, { mediaId: "m" })).toBeNull();
  });

  it("refuses to delete a composition placed elsewhere", async () => {
    const inner = await ok(createComposition, {});
    const outer = await ok(createComposition, {});
    await ok(setMain, outer);
    addTo(outer.compositionId, {
      ...text("p", "", 0),
      kind: "composition",
      compositionRef: inner.compositionId,
    });
    expect(await failure(deleteComposition, inner)).toBe("composition.in_use");
  });

  it("duplicates tracks, clips, links and junctions under new ids", async () => {
    const { compositionId } = await ok(createComposition, { name: "Intro" });
    const [v, a] = state().compositions[compositionId]!.trackOrder as [string, string];
    write((draft) => {
      draft.clips.l = text("l", v, 0);
      draft.clips.r = text("r", v, S);
      draft.clips.s = text("s", a, 0, { linkId: "k" });
      draft.clips.l.linkId = "k";
      draft.tracks[v]!.clipIds = ["l", "r"];
      draft.tracks[a]!.clipIds = ["s"];
      draft.junctions.j = {
        id: "j",
        kind: "cut",
        trackId: v,
        leftClipId: "l",
        rightClipId: "r",
        duration: 0,
        props: {},
      };
    });
    const copy = await ok(duplicateComposition, { compositionId });
    expect(state().compositions[copy.compositionId]!.name).toBe("Intro copy");
    const [cv, ca] = state().compositions[copy.compositionId]!.trackOrder as [string, string];
    const [cl, cr] = state().tracks[cv]!.clipIds as [string, string];
    const cs = state().tracks[ca]!.clipIds[0]!;
    expect(cl).not.toBe("l");
    expect(state().clips[cl]!.trackId).toBe(cv);
    expect(state().clips[cl]!.linkId).toBe(state().clips[cs]!.linkId);
    expect(state().clips[cl]!.linkId).not.toBe("k");
    const junction = Object.values(state().junctions).find((j) => j.trackId === cv)!;
    expect([junction.leftClipId, junction.rightClipId]).toEqual([cl, cr]);
  });

  it("a duplicated composition's matte names the copied track", async () => {
    const { compositionId } = await ok(createComposition, {});
    const [v] = state().compositions[compositionId]!.trackOrder as [string, string];
    write((draft) => {
      draft.clips.l = text("l", v, 0, { matte: { trackId: v, by: "luma" } });
      draft.tracks[v]!.clipIds = ["l"];
    });
    const copy = await ok(duplicateComposition, { compositionId });
    const [cv] = state().compositions[copy.compositionId]!.trackOrder as [string, string];
    const cl = state().tracks[cv]!.clipIds[0]!;
    expect(state().clips[cl]!.matte).toEqual({ trackId: cv, by: "luma" });
  });

  it("a copy keeps the other mix's track levels under its own track ids", async () => {
    const { compositionId } = await ok(createComposition, { name: "Intro" });
    const audio = state().compositions[compositionId]!.trackOrder[1]!;
    write((draft) => {
      draft.compositions[compositionId]!.mix = {
        master: { volumeDb: 0 },
        activeMix: "a",
        otherMix: { master: { volumeDb: 0 }, tracks: { [audio]: { volumeDb: -6, pan: 0 } } },
      };
    });
    const copy = await ok(duplicateComposition, { compositionId });
    const made = state().compositions[copy.compositionId]!;
    const copyAudio = made.trackOrder[1]!;
    expect(copyAudio).not.toBe(audio);
    expect(made.mix?.otherMix?.tracks).toEqual({ [copyAudio]: { volumeDb: -6, pan: 0 } });
    expect(state().compositions[compositionId]!.mix?.otherMix?.tracks[audio]).toBeDefined();
  });

  it("a copy's ducks listen to the copied tracks", async () => {
    const { compositionId } = await ok(createComposition, { name: "Intro" });
    const [video, audio] = state().compositions[compositionId]!.trackOrder as [string, string];
    const duck = (listensTo: string[]) => ({
      id: "fx1",
      kind: "duck" as const,
      on: true,
      listensTo,
      depthDb: -9,
      attackMs: 20,
      releaseMs: 300,
    });
    write((draft) => {
      draft.tracks[audio]!.mix = { volumeDb: 0, pan: 0, effects: [duck([video])] };
      draft.compositions[compositionId]!.mix = {
        master: { volumeDb: 0 },
        activeMix: "a",
        otherMix: {
          master: { volumeDb: 0 },
          tracks: { [audio]: { volumeDb: 0, pan: 0, effects: [duck([video])] } },
        },
      };
    });
    const copy = await ok(duplicateComposition, { compositionId });
    const [copyVideo, copyAudio] = state().compositions[copy.compositionId]!.trackOrder as [
      string,
      string,
    ];
    const live = state().tracks[copyAudio]!.mix!.effects![0]!;
    const held = state().compositions[copy.compositionId]!.mix!.otherMix!.tracks[copyAudio]!;
    expect(live).toMatchObject({ listensTo: [copyVideo] });
    expect(held.effects![0]).toMatchObject({ listensTo: [copyVideo] });
    expect(state().tracks[audio]!.mix!.effects![0]).toMatchObject({ listensTo: [video] });
  });

  it("a copy's groups are its own, and its sends and ducks follow them", async () => {
    const { compositionId } = await ok(createComposition, { name: "Intro" });
    const [video, audio] = state().compositions[compositionId]!.trackOrder as [string, string];
    const bus = { id: "bus1", name: "Music", volumeDb: -3, muted: false };
    write((draft) => {
      draft.tracks[audio]!.mix = {
        volumeDb: 0,
        pan: 0,
        busId: "bus1",
        effects: [
          {
            id: "fx1",
            kind: "duck",
            on: true,
            listensTo: [video, "bus1"],
            depthDb: -9,
            attackMs: 20,
            releaseMs: 300,
          },
        ],
      };
      draft.compositions[compositionId]!.mix = {
        master: { volumeDb: 0 },
        activeMix: "a",
        buses: [bus],
      };
    });
    const copy = await ok(duplicateComposition, { compositionId });
    const made = state().compositions[copy.compositionId]!;
    const [copyVideo, copyAudio] = made.trackOrder as [string, string];
    const copyBus = made.mix!.buses![0]!;
    expect(copyBus).toMatchObject({ name: "Music", volumeDb: -3 });
    expect(copyBus.id).not.toBe("bus1");
    const mix = state().tracks[copyAudio]!.mix!;
    expect(mix.busId).toBe(copyBus.id);
    expect(mix.effects![0]).toMatchObject({ listensTo: [copyVideo, copyBus.id] });
    expect(state().tracks[audio]!.mix!.busId).toBe("bus1");
  });

  describe("the automatic start", () => {
    const ready = (media: Record<string, MediaProbe>) =>
      kernel.modules.require(mediaRef).probes.setState({ probes: media });
    const addFile = (id: string, name: string, kind: "video" | "audio" | "image") =>
      write((draft) => {
        draft.media[id] = { id, name, path: `/${name}`, kind, size: 1 };
        draft.mediaOrder.push(id);
      });
    const meta = { width: 3840, height: 2160, fps: 30_000 / 1001, duration: 12 * S };

    beforeEach(() => {
      addFile("v", "beach.mp4", "video");
      addFile("a", "song.wav", "audio");
      ready({
        v: { status: "pending", proxy: { state: "encoding", hasAudio: true, meta } },
        a: { status: "ready", duration: 5 * S },
        p: { status: "pending" },
      });
    });

    it("takes a size from an animated image, not the rate of its frames", async () => {
      addFile("g", "loop.gif", "image");
      ready({
        g: {
          status: "ready",
          duration: S,
          width: 160,
          height: 120,
          proxy: {
            state: "ready",
            meta: { width: 160, height: 120, fps: 10, duration: S, frames: 10 },
          },
        },
      });
      const { compositionId } = await ok(createFromMedia, { mediaIds: ["g"] });
      expect(state().compositions[compositionId]!.format).toMatchObject({ fps: 30 });
    });

    it("makes a composition matching the file, in one undo step", async () => {
      const { compositionId } = await ok(createFromMedia, { mediaIds: ["v"] });
      expect(state().compositions[compositionId]).toMatchObject({
        name: "beach",
        format: { width: 3840, height: 2160, fps: 30_000 / 1001 },
        extendToFit: true,
        duration: 12 * S,
      });
      expect(state().mainCompositionId).toBe(compositionId);
      kernel.history.undo(LOCAL_ACTOR);
      expect(state().compositions).toEqual({});
      expect(state().clips).toEqual({});
    });
  });

  describe("placing", () => {
    it("refuses a cycle, direct and through another composition", async () => {
      const a = await ok(createComposition, {});
      const outer = await ok(createComposition, {});
      view().setOpen(LOCAL_ACTOR, outer.compositionId);
      await ok(placeComposition, a);
      view().setOpen(LOCAL_ACTOR, a.compositionId);
      expect(await failure(placeComposition, a)).toBe("composition.cycle");
      expect(await failure(placeComposition, outer)).toBe("composition.cycle");
    });

    it("places a picture and a linked sound clip, even for a silent composition", async () => {
      const intro = await ok(createComposition, { duration: 5 * S });
      const main = await ok(createComposition, {});
      const { clips } = (await ok(placeComposition, intro)) as unknown as { clips: string[] };
      expect(clips).toHaveLength(2);
      const [picture, sound] = clips.map((id) => state().clips[id]!);
      expect(picture).toMatchObject({ kind: "composition", duration: 5 * S });
      expect(sound!.linkId).toBe(picture!.linkId);
      expect(sound!.compositionRef).toBe(intro.compositionId);
      expect(state().tracks[sound!.trackId]!.kind).toBe("audio");
      expect(state().tracks[picture!.trackId]!.compositionId).toBe(main.compositionId);
    });

    it("limits a placement's trim to the composition's length", async () => {
      const intro = await ok(createComposition, { duration: 5 * S });
      await ok(createComposition, {});
      const { clips } = (await ok(placeComposition, intro)) as unknown as { clips: string[] };
      await kernel.bus.run(trimClip, { clipId: clips[0]!, edge: "end", time: 9 * S });
      expect(state().clips[clips[0]!]!.duration).toBe(5 * S);
    });

    it("splits a placement keeping both halves on the same composition, with an Extend to fit home", async () => {
      const intro = await ok(createComposition, { duration: 5 * S });
      await ok(createComposition, { extendToFit: true });
      await ok(placeComposition, intro);
      await ok(splitAt, { at: 2 * S });
      const pictures = Object.values(state().clips).filter((c) => c.compositionRef);
      expect(pictures).toHaveLength(4);
      expect(pictures.map((c) => c.sourceIn).sort((a, b) => a - b)).toEqual([0, 0, 2 * S, 2 * S]);
    });
  });

  describe("making a placement unique", () => {
    /** `main` plays `intro` twice, and `intro` plays `logo`. */
    async function nested() {
      const logo = await ok(createComposition, { name: "Logo" });
      const intro = await ok(createComposition, { name: "Intro" });
      await ok(placeComposition, logo);
      await ok(createComposition, { name: "Main" });
      const first = (await ok(placeComposition, intro)) as unknown as { clips: string[] };
      const second = (await ok(placeComposition, intro)) as unknown as { clips: string[] };
      return { logo, intro, first: first.clips, second: second.clips };
    }

    it("points one placement and its sound at a copy, leaving the others", async () => {
      const { intro, first, second } = await nested();
      const { compositionId } = await ok(makeUnique, { clipId: first[0] });
      expect(state().clips[first[0]!]!.compositionRef).toBe(compositionId);
      expect(state().clips[first[1]!]!.compositionRef).toBe(compositionId);
      expect(state().clips[second[0]!]!.compositionRef).toBe(intro.compositionId);
      expect(state().compositions[compositionId]!.name).toBe("Intro copy");
    });

    it("keeps inner compositions shared", async () => {
      const { logo, first } = await nested();
      await ok(makeUnique, { clipId: first[0] });
      expect(placementsOf(state(), logo.compositionId)).toHaveLength(4);
    });

    it("undoes in one step", async () => {
      const { intro, first } = await nested();
      const before = Object.keys(state().compositions).length;
      await ok(makeUnique, { clipId: first[0] });
      kernel.history.undo(LOCAL_ACTOR);
      expect(state().clips[first[0]!]!.compositionRef).toBe(intro.compositionId);
      expect(Object.keys(state().compositions)).toHaveLength(before);
    });
  });

  describe("grouping", () => {
    async function twoClips() {
      const { compositionId } = await ok(createComposition, {});
      const [v] = state().compositions[compositionId]!.trackOrder as [string, string];
      write((draft) => {
        draft.clips.a = text("a", v, 2 * S, { duration: 2 * S });
        draft.clips.b = text("b", v, 6 * S, { duration: 2 * S });
        draft.tracks[v]!.clipIds = ["a", "b"];
      });
      return { compositionId, v };
    }

    it("groups in one undo step, with Extend to fit off and times from 0", async () => {
      const { v } = await twoClips();
      const { compositionId } = await ok(groupClips, { clipIds: ["a", "b"] });
      expect(state().compositions[compositionId]).toMatchObject({
        extendToFit: false,
        duration: 6 * S,
      });
      expect(state().clips.a!.start).toBe(0);
      expect(state().clips.b!.start).toBe(4 * S);
      const placed = placementsOf(state(), compositionId);
      expect(placed).toHaveLength(2);
      expect(placed.find((c) => c.trackId === v)).toMatchObject({ start: 2 * S, duration: 6 * S });
      kernel.history.undo(LOCAL_ACTOR);
      expect(state().clips.a!.start).toBe(2 * S);
      expect(state().tracks[v]!.clipIds).toEqual(["a", "b"]);
    });

    it("grouping a clip with its matte track keeps the matte on the copy", async () => {
      const { compositionId, v } = await twoClips();
      write((draft) => {
        draft.clips.a!.matte = { trackId: v, by: "alpha" };
      });
      const group = await ok(groupClips, { clipIds: ["a", "b"] });
      const lane = state().clips.a!.trackId;
      expect(lane).not.toBe(v);
      expect(state().clips.a!.matte).toEqual({ trackId: lane, by: "alpha" });
      expect(group).toMatchObject({ droppedMattes: [] });
      expect(compositionId).not.toBe(group.compositionId);
    });

    it("grouping a clip without its matte track drops the matte and lists it", async () => {
      const { compositionId } = await twoClips();
      const [, a] = state().compositions[compositionId]!.trackOrder as [string, string];
      write((draft) => {
        draft.clips.a!.matte = { trackId: a, by: "alpha" };
      });
      const group = await ok(groupClips, { clipIds: ["a", "b"] });
      expect(state().clips.a!.matte).toBeUndefined();
      expect(group).toMatchObject({ droppedMattes: ["a"] });
    });

    it("refuses with composition.group_blocked, changing nothing", async () => {
      const { v } = await twoClips();
      write((draft) => {
        draft.clips.c = text("c", v, 4.5 * S);
        draft.tracks[v]!.clipIds = ["a", "c", "b"];
      });
      const before = state();
      expect(await failure(groupClips, { clipIds: ["a", "b"] })).toBe("composition.group_blocked");
      expect(state()).toBe(before);
    });
  });

  it("scales what sits in a composition when asked, in one step with the size", async () => {
    const { compositionId } = await ok(createComposition, {
      format: { width: 1080, height: 1920, fps: 30 },
    });
    addTo(compositionId, {
      ...text("t", "", 0, { transform: { ...IDENTITY_TRANSFORM, y: 600 } }),
      kind: "media",
    });
    await ok(setSettings, {
      compositionId,
      format: { width: 1920, height: 1080, fps: 30 },
      resize: "scale",
    });
    expect(state().clips.t!.transform!.y).toBeCloseTo(600 * (1080 / 1920));
    kernel.history.undo(LOCAL_ACTOR);
    expect(state().clips.t!.transform!.y).toBe(600);
    expect(state().compositions[compositionId]!.format.width).toBe(1080);
  });

  it("resizing with scale scales masks", async () => {
    const { compositionId } = await ok(createComposition, {
      format: { width: 1920, height: 1080, fps: 30 },
    });
    addTo(compositionId, {
      ...text("t", "", 0, { masks: { m1: { ...mask } }, maskOrder: ["m1"] }),
      kind: "media",
    });
    await ok(setSettings, {
      compositionId,
      format: { width: 960, height: 540, fps: 30 },
      resize: "scale",
    });
    expect(state().clips.t!.masks!.m1!.shape).toMatchObject({ width: 200, height: 100 });
  });

  it("resizing with scale scales the masks of a picture that follows the frame", async () => {
    await kernel.modules.loadAll([transformModule, solidModule]);
    const { compositionId } = await ok(createComposition, {
      format: { width: 1920, height: 1080, fps: 30 },
    });
    addTo(compositionId, {
      ...text("t", "", 0, { masks: { m1: { ...mask } }, maskOrder: ["m1"] }),
      kind: "solid",
    });
    await ok(setSettings, {
      compositionId,
      format: { width: 960, height: 540, fps: 30 },
      resize: "scale",
    });
    expect(state().clips.t!.masks!.m1!.shape).toMatchObject({ width: 200, height: 100 });
    expect(state().clips.t!.transform).toBeUndefined();
  });

  it("resizing with scale keeps a natural-size picture's mask on it, as a text clip's", async () => {
    await kernel.modules.loadAll([transformModule, solidModule]);
    const { compositionId } = await ok(createComposition, {
      format: { width: 1920, height: 1080, fps: 30 },
    });
    // A sized solid is drawn at its own size (fit "none"), like text and stickers.
    addTo(compositionId, {
      ...text("t", "", 0, { masks: { m1: { ...mask } }, maskOrder: ["m1"] }),
      kind: "solid",
      props: { width: 600, height: 300 },
      transform: { ...IDENTITY_TRANSFORM },
    });
    await ok(setSettings, {
      compositionId,
      format: { width: 960, height: 540, fps: 30 },
      resize: "scale",
    });
    expect(state().clips.t!.masks!.m1!.shape).toMatchObject({ width: 400, height: 200 });
    expect(state().clips.t!.transform!.scale).toBeCloseTo(0.5);
  });

  it("refuses a length under one frame, which would shrink every placement to nothing", async () => {
    const { compositionId } = await ok(createComposition, {});
    expect(await failure(setSettings, { compositionId, duration: 1 })).toBe(
      "composition.too_short",
    );
    expect(await failure(createComposition, { duration: 1 })).toBe("composition.too_short");
  });

  it("groups a clip with a transition at the edge, and ends the neighbour there", async () => {
    const { compositionId } = await ok(createComposition, {});
    const [v] = state().compositions[compositionId]!.trackOrder as [string, string];
    write((draft) => {
      draft.clips.l = text("l", v, 0, { duration: 3 * S });
      draft.clips.m = text("m", v, 2 * S, { duration: 3 * S, kind: "media", mediaId: "m" });
      draft.clips.r = text("r", v, 4 * S, { duration: 3 * S, kind: "media", mediaId: "m" });
      draft.tracks[v]!.clipIds = ["l", "m", "r"];
      const junction = { kind: "cut", trackId: v, duration: S, props: {} };
      draft.junctions.a = { ...junction, id: "a", leftClipId: "l", rightClipId: "m" };
      draft.junctions.b = { ...junction, id: "b", leftClipId: "m", rightClipId: "r" };
    });
    const { compositionId: grouped } = await ok(groupClips, { clipIds: ["m"] });
    expect(state().junctions).toEqual({});
    expect(state().clips.l!.duration).toBe(2 * S);
    expect(state().clips.r).toMatchObject({ start: 5 * S, sourceIn: S, duration: 2 * S });
    const [picture] = placementsOf(state(), grouped);
    expect(picture).toMatchObject({ start: 2 * S, duration: 3 * S });
  });

  describe("motion paths", () => {
    const LINE = [
      { x: 0, y: 0, inX: 0, inY: 0, outX: 0, outY: 0 },
      { x: 100, y: 50, inX: 0, inY: 0, outX: 0, outY: 0 },
    ];

    /** A composition with a path `p` and clip `a` following it. */
    async function followed() {
      const { compositionId } = await ok(createComposition, {});
      const [v] = state().compositions[compositionId]!.trackOrder as [string, string];
      write((draft) => {
        draft.paths = {
          p: { id: "p", compositionId, name: "Path 1", delay: 0, closed: false, points: LINE },
        };
        draft.clips.a = text("a", v, 0, {
          duration: 2 * S,
          follow: { ...NO_FOLLOW, pathId: "p", progress: 0.5 },
        });
        draft.tracks[v]!.clipIds = ["a"];
      });
      return { compositionId, v };
    }

    const followerIn = (compositionId: string) =>
      Object.values(state().clips).find(
        (c) => c.follow && state().tracks[c.trackId]?.compositionId === compositionId,
      )!;

    it("duplicating a composition copies its paths and followers follow the copy", async () => {
      const { compositionId } = await followed();
      const copy = await ok(duplicateComposition, { compositionId });
      const clip = followerIn(copy.compositionId);
      expect(clip.follow!.pathId).not.toBe("p");
      expect(state().paths![clip.follow!.pathId]).toMatchObject({
        compositionId: copy.compositionId,
        points: LINE,
      });
    });

    it("grouping followers keeps them following a copied path", async () => {
      await followed();
      const { compositionId } = await ok(groupClips, { clipIds: ["a"] });
      const pathId = state().clips.a!.follow!.pathId;
      expect(state().paths![pathId]!.compositionId).toBe(compositionId);
    });

    it("resizing scales path points", async () => {
      const { compositionId } = await followed();
      const format = state().compositions[compositionId]!.format;
      await ok(setSettings, {
        compositionId,
        format: { ...format, width: format.width * 2, height: format.height * 2 },
        resize: "scale",
      });
      expect(state().paths!.p!.points[1]).toMatchObject({ x: 200, y: 100 });
    });

    it("duplicating a composition copies all its subtitle styles in order; cues use the copies", async () => {
      const { compositionId, v } = await followed();
      const style = (sid: string) => ({
        id: sid,
        compositionId,
        name: sid,
        color: "blue" as const,
        props: {},
        position: { x: 0, y: 0 },
      });
      write((draft) => {
        draft.subtitleStyles = { s1: style("s1"), s2: style("s2") };
        draft.compositions[compositionId]!.subtitleStyleOrder = ["s2", "s1"];
        draft.clips.c = text("c", v, 3 * S, { subtitle: { styleId: "s1" } });
        draft.tracks[v]!.clipIds.push("c");
      });
      const copy = await ok(duplicateComposition, { compositionId });
      const order = state().compositions[copy.compositionId]!.subtitleStyleOrder!;
      expect(order.map((sid) => state().subtitleStyles![sid]!.name)).toEqual(["s2", "s1"]);
      expect(
        order.every((sid) => state().subtitleStyles![sid]!.compositionId === copy.compositionId),
      ).toBe(true);
      const cue = Object.values(state().clips).find(
        (c) => c.subtitle && state().tracks[c.trackId]?.compositionId === copy.compositionId,
      )!;
      expect(cue.subtitle!.styleId).toBe(order[1]);
      expect(state().compositions[compositionId]!.subtitleStyleOrder).toEqual(["s2", "s1"]);
    });

    it("deleting a composition deletes its paths", async () => {
      const { compositionId } = await followed();
      await ok(createComposition, {});
      await ok(setMain, {
        compositionId: Object.keys(state().compositions).find((id) => id !== compositionId)!,
      });
      await ok(deleteComposition, { compositionId });
      expect(state().paths?.p).toBeUndefined();
    });
  });
});
