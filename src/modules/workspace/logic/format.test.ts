import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createKernel, defineCommand } from "@/core";
import {
  createEmptyProject,
  createProjectModule,
  projectRef,
  writeKey,
  trackValue,
  type Clip,
  type KeyEase,
  type KeyTrack,
  type Keyframe,
  type ProjectState,
} from "@/modules/project";
import { decodeProject, encodeProject } from "./format";

const document: ProjectState = {
  ...createEmptyProject(),
  description: "Launch teaser",
  media: { a: { id: "a", name: "a.mp4", path: "/a.mp4", kind: "video", size: 1 } },
  mediaOrder: ["a"],
};

function file(change: (json: Record<string, unknown>) => void): string {
  const json = JSON.parse(encodeProject(document, "1.0.0", new Date(0))) as Record<string, unknown>;
  change(json);
  return JSON.stringify(json);
}

function codeOf(text: string): string | undefined {
  try {
    decodeProject(text);
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

/** Whether the app takes the document, as opening a project hands it to the store. */
async function accepted(opened: ProjectState): Promise<unknown> {
  const open = defineCommand({
    id: "test.open",
    label: "Open",
    description: "Replaces the document.",
    undoable: false,
    input: z.object({}),
    run(ctx) {
      ctx.replace(ctx.require(projectRef).store, opened);
    },
  });
  const kernel = await createKernel();
  await kernel.modules.load(createProjectModule());
  kernel.bus.register(open);
  return kernel.bus.run(open, {});
}

describe("project file", () => {
  it("gives back what was saved", () => {
    expect(decodeProject(encodeProject(document, "1.0.0", new Date(0)))).toEqual(document);
  });

  it("saves version 4 only with grades, and drops a broken grade instead of refusing the file", () => {
    expect(JSON.parse(encodeProject(document, "1.0.0", new Date(0))).version).toBe(2);
    const graded: ProjectState = {
      ...document,
      clips: {
        c: {
          id: "c",
          trackId: "t",
          kind: "video",
          start: 0,
          sourceIn: 0,
          duration: 1,
          props: {},
          grade: { nodes: 3, out: null },
        } as unknown as Clip,
      },
    };
    const text = encodeProject(graded, "1.0.0", new Date(0));
    expect(JSON.parse(text).version).toBe(4);
    expect(decodeProject(text).clips.c!.grade).toBeUndefined();
  });

  it("opens a library solid with no size, and keeps one that has a size", () => {
    const solids = {
      a: { id: "a", name: "Match", color: "#000000" },
      b: { id: "b", name: "Own", color: "#000000", width: 10, height: 20 },
    };
    const text = file((json) => Object.assign(json.document as object, { solids }));
    expect(decodeProject(text).solids).toEqual(solids);
  });

  it("opens a version 1 file with no bins", () => {
    const old = file((json) => {
      json.version = 1;
      for (const key of ["bins", "binOrder", "solids", "solidOrder"]) {
        delete (json.document as Record<string, unknown>)[key];
      }
    });
    expect(decodeProject(old)).toEqual(document);
    expect(decodeProject(old).bins).toEqual({});
    expect(decodeProject(old).binOrder).toEqual([]);
  });

  it("saves version 2 without keys, 3 with them, and opens both", () => {
    const clip: Clip = {
      id: "c",
      trackId: "t",
      kind: "text",
      start: 0,
      sourceIn: 0,
      duration: 1_000_000,
      props: {},
      animation: {
        "transform.x": {
          blend: "number",
          shared: true,
          keys: [{ id: "k0", t: 0, value: 5 }],
        },
      },
      animationOrigin: 250_000,
    };
    const animated: ProjectState = { ...document, clips: { c: clip } };
    const text = encodeProject(animated, "1.0.0", new Date(0));
    expect((JSON.parse(text) as { version: number }).version).toBe(3);
    expect(decodeProject(text)).toEqual(animated);
    const plain = encodeProject(document, "1.0.0", new Date(0));
    expect((JSON.parse(plain) as { version: number }).version).toBe(2);
    expect(decodeProject(plain)).toEqual(document);
  });

  it("refuses what it can't trust", () => {
    expect(codeOf("not json")).toBe("workspace.not_a_project");
    expect(codeOf(file((json) => (json.format = "other")))).toBe("workspace.not_a_project");
    expect(codeOf(file((json) => (json.version = 99)))).toBe("workspace.too_new");
    expect(codeOf(file((json) => (json.document = { media: {} })))).toBe("workspace.damaged");
  });

  const followed: ProjectState = {
    ...document,
    tracks: {
      t: {
        id: "t",
        compositionId: "c",
        kind: "video",
        name: "V",
        clipIds: ["c"],
        muted: false,
        hidden: false,
      },
    },
    clips: {
      c: {
        id: "c",
        trackId: "t",
        kind: "text",
        start: 0,
        sourceIn: 0,
        duration: 1,
        props: {},
        follow: { pathId: "p", progress: 0, orient: false, repeat: "pingpong", laps: 4 },
      },
    },
    paths: {
      p: {
        id: "p",
        compositionId: "c",
        name: "Path 1",
        closed: false,
        points: [
          { x: 0, y: 0, inX: 0, inY: 0, outX: 0, outY: 0 },
          { x: 1, y: 1, inX: 0, inY: 0, outX: 0, outY: 0 },
        ],
        delay: 250_000,
      },
    },
    pathDelay: 450_000,
  };

  it("a project with paths, their delays and laps round-trips at version 5", () => {
    const text = encodeProject(followed, "1.0.0", new Date(0));
    expect(JSON.parse(text).version).toBe(5);
    expect(decodeProject(text)).toEqual(followed);
  });

  it("a dangling follow is dropped on open", () => {
    const text = encodeProject({ ...followed, paths: {} }, "1.0.0", new Date(0));
    expect(decodeProject(text).clips.c!.follow).toBeUndefined();
  });
  const masked = (change: (clip: Clip) => void): ProjectState => {
    const clip: Clip = { ...followed.clips.c! };
    delete clip.follow;
    change(clip);
    return { ...followed, paths: {}, clips: { c: clip } };
  };
  const mask = {
    id: "m",
    name: "Mask 1",
    color: "pink",
    mode: "add",
    opacity: 1,
    feather: 4,
    expansion: 0,
    x: 0,
    y: 0,
    rotation: 0,
    shape: { kind: "rectangle", width: 100, height: 50, roundness: 0.2 },
  } as const;

  it("writes version 6 only when a clip has masks or a matte", () => {
    const plain = masked(() => {});
    expect(JSON.parse(encodeProject(plain, "1.0.0", new Date(0))).version).toBeLessThanOrEqual(5);
    const withMask = masked((clip) => {
      clip.masks = { m: mask };
      clip.maskOrder = ["m"];
    });
    expect(JSON.parse(encodeProject(withMask, "1.0.0", new Date(0))).version).toBe(6);
  });

  it("reads masks back unchanged", () => {
    const withMask = masked((clip) => {
      clip.masks = { m: mask };
      clip.maskOrder = ["m"];
      clip.matte = { trackId: "t", by: "luma", invert: true };
    });
    expect(decodeProject(encodeProject(withMask, "1.0.0", new Date(0)))).toEqual(withMask);
  });

  it("a star with a fractional point count saves and reopens", () => {
    const star = masked((clip) => {
      clip.masks = {
        m: { ...mask, shape: { kind: "star", width: 100, height: 100, points: 5.5, inner: 0.5 } },
      };
      clip.maskOrder = ["m"];
    });
    expect(decodeProject(encodeProject(star, "1.0.0", new Date(0)))).toEqual(star);
  });

  it("drops a matte whose track is missing", () => {
    const text = encodeProject(
      masked((clip) => (clip.matte = { trackId: "gone", by: "alpha" })),
      "1.0.0",
      new Date(0),
    );
    expect(decodeProject(text).clips.c!.matte).toBeUndefined();
  });

  const S = 1_000_000;
  const strong: KeyEase = { kind: "bezier", x1: 1, y1: 0, x2: 0, y2: 1 };
  const curves: KeyEase[] = [
    strong,
    { kind: "bezier", x1: 0.34, y1: 2.5, x2: 0.64, y2: 1 },
    { kind: "value", x1: 0.3, v1: 80, x2: 0.7, v2: -80 },
    {
      kind: "curve",
      parts: [
        { x1: 0.2, y1: 0, x2: 0.5, y2: 1.5, x: 0.5, y: 1.2 },
        { x1: 0.5, y1: 0.8, x2: 0.8, y2: 1, x: 1, y: 1 },
      ],
    },
  ];
  const numbers = (keys: Partial<Keyframe>[] = [{}], rest: object = {}): KeyTrack => ({
    blend: "number",
    keys: keys.map((key, i) => ({ id: `k${i}`, t: i * S, value: i * 100, ...key })),
    ...rest,
  });
  const keyed = (animation: Record<string, KeyTrack>) =>
    masked((clip) => (clip.animation = animation));
  const versionOf = (project: ProjectState) =>
    (JSON.parse(encodeProject(project, "1.0.0", new Date(0))) as { version: number }).version;
  const reopened = (project: ProjectState) =>
    decodeProject(encodeProject(project, "1.0.0", new Date(0)));
  /** `followed` with a volume line on the track and the master, in mix A and mix B. */
  const lined = (line: (where: string) => KeyTrack): ProjectState => {
    const mix = (where: string) => ({ volumeDb: 0, pan: 0, volumeLine: line(where) });
    return {
      ...followed,
      tracks: { t: { ...followed.tracks.t!, mix: mix("track") } },
      compositions: {
        c: {
          id: "c",
          name: "Main",
          format: { width: 10, height: 10, fps: 30 },
          background: "#000000",
          duration: 1,
          extendToFit: true,
          trackOrder: ["t"],
          mix: {
            master: { volumeDb: 0, volumeLine: line("master") },
            activeMix: "a",
            otherMix: {
              tracks: { t: mix("otherTrack") },
              master: { volumeDb: 0, volumeLine: line("otherMaster") },
            },
          },
        },
      },
    };
  };

  it("saves version 8 only when keys use something new, and reads it back unchanged", () => {
    const eased = (ease: KeyEase) => numbers([{ ease }, {}]);
    const triggers: KeyTrack[] = [
      { blend: "mix", keys: [{ id: "k", t: 0, value: { a: [1, "#000000", true] } }] },
      numbers([{}], { before: "loop" }),
      numbers([{}], { after: "offset" }),
      numbers([{}], { wrap: 360 }),
      numbers([{}], { bounded: true }),
      eased(curves[2]!),
      eased({ kind: "spring", bounces: 2, decay: 5 }),
      eased({ kind: "steps", count: 4 }),
      eased(curves[3]!),
      eased({ kind: "bezier", x1: 1.2, y1: 0, x2: 0.9, y2: 1 }),
      eased({ kind: "bezier", x1: 0.1, y1: 0, x2: -0.1, y2: 1 }),
    ];
    for (const track of triggers) {
      const project = keyed({ x: track });
      expect(versionOf(project), JSON.stringify(track)).toBe(8);
      expect(reopened(project)).toEqual(project);
    }
    const lines = lined((where) =>
      numbers([{}], where === "otherMaster" ? { after: "offset" } : {}),
    );
    expect(versionOf(lines)).toBe(8);
    expect(reopened(lines)).toEqual(lines);
    const plain = keyed({ x: numbers([{ ease: strong }, {}], { after: "loop" }) });
    expect(versionOf(plain)).toBe(3);
  });

  it("keeps every track after keys are added all along strong curves", () => {
    const animation = Object.fromEntries(
      curves.map((ease, n) => {
        let track = numbers([{ ease }, { t: S }]);
        for (let i = 1; i <= 30; i++) {
          const t = Math.round((i * S) / 31);
          track = writeKey(track, t, trackValue(track, t), 0);
        }
        expect(track.keys).toHaveLength(32);
        return [`x${n}`, track];
      }),
    );
    const project = keyed(animation);
    expect(reopened(project)).toEqual(JSON.parse(JSON.stringify(project)));
  });

  it("keeps keys that share a time", () => {
    const project = keyed({ x: numbers([{}, { t: S }, { t: S }]) });
    expect(reopened(project)).toEqual(project);
  });

  it("sorts keys that are out of order instead of dropping their track", () => {
    const project = keyed({ x: numbers([{ t: 2 * S }, { t: S }, { t: 0 }, { t: S }]) });
    const ids = reopened(project).clips.c!.animation!.x!.keys.map((key) => key.id);
    expect(ids).toEqual(["k2", "k1", "k3", "k0"]);
  });

  it("opens keys without a usable id of their own, and gives them one", () => {
    const track = numbers([{ id: undefined }, { id: "" }, { id: 7 as never }, {}, { id: "k3" }]);
    const keys = reopened(keyed({ x: track })).clips.c!.animation!.x!.keys;
    expect(keys.map((key) => key.value)).toEqual([0, 100, 200, 300, 400]);
    expect(keys.every((key) => typeof key.id === "string" && key.id !== "")).toBe(true);
    expect(new Set(keys.map((key) => key.id)).size).toBe(5);
    expect(keys[3]!.id).toBe("k3");
  });

  it("drops a broken track, on a clip, a grade version and a volume line, and opens the rest", async () => {
    const good = numbers([{}, {}]);
    const broken = [
      numbers([{ t: undefined }]),
      numbers([{ value: "1" }]),
      numbers([{ value: null as never }]),
      numbers([{ ease: { kind: "steps", count: 0 } }, {}]),
      numbers([{ ease: curves[2]!, value: "#000000" }], { blend: "color" }),
      numbers([{ value: { a: [null as never] } }], { blend: "mix" }),
      numbers([{}], { blend: "nope" }),
      numbers([{}], { after: "nope" }),
      numbers([]),
      numbers([{ value: JSON.parse("[".repeat(2000) + "]".repeat(2000)) as never }], {
        blend: "mix",
      }),
    ];
    const tracks = Object.fromEntries(broken.map((track, i) => [`x${i}`, track]));
    const project = masked((clip) => {
      clip.animation = { ...tracks, good };
      clip.gradeVersions = {
        B: { animation: { bad: broken[0]!, good } },
        C: { animation: tracks },
        D: { animation: [1, 2] as never },
        E: { animation: "abc" as never },
        F: null as never,
      };
    });
    const whole = reopened({
      ...project,
      compositions: lined(() => good).compositions,
      compositionOrder: ["c"],
      mainCompositionId: "c",
    });
    expect(await accepted(whole)).toEqual({ ok: true });
    const opened = whole.clips.c!;
    expect(opened.animation).toEqual({ good });
    expect(opened.gradeVersions).toEqual({
      B: { animation: { good } },
      C: {},
      D: {},
      E: {},
    });
    const none = masked((clip) => (clip.gradeVersions = { B: null as never }));
    expect(reopened(none).clips.c!.gradeVersions).toBeUndefined();

    const notNumbers = numbers([{ value: "#000000" }], { blend: "color" });
    for (const line of [broken[1]!, notNumbers]) {
      const lines = reopened(lined(() => line));
      expect(lines.tracks.t!.mix).toBeUndefined();
      expect(lines.compositions.c!.mix).toEqual({
        master: { volumeDb: 0 },
        activeMix: "a",
        otherMix: { tracks: {}, master: { volumeDb: 0 } },
      });
    }
  });

  it("existing versions stay as they were", () => {
    const cue = masked((clip) => (clip.subtitle = { styleId: "s" }));
    const withMask = masked((clip) => (clip.masks = { m: mask }));
    const graded = masked((clip) => (clip.gradeVersion = "B"));
    const projects = [cue, withMask, followed, graded, keyed({ x: numbers() }), document];
    expect(projects.map(versionOf)).toEqual([7, 6, 5, 4, 3, 2]);
  });
});
