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
  type ClipMotion,
  type Gradient,
  type KeyEase,
  type KeyTrack,
  type Keyframe,
  type ProjectState,
} from "@/modules/project";
import { playable } from "@/modules/text";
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
      a: { id: "a", name: "Match", fill: "#000000" },
      b: { id: "b", name: "Own", fill: "#000000", width: 10, height: 20 },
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

  it("saves motion as version 10, and drops only the part it can't play", () => {
    const block = { preset: "slide", duration: 5, delay: 0, options: { direction: "left" } };
    const motion: ClipMotion = {
      in: {
        ...block,
        ease: { kind: "linear" },
        channels: [{ field: "x", away: -1, by: 0.5 }],
        blur: 0.5,
        origin: { x: 0, y: 0.5 },
      },
      // A split leaves the right half's turns late by less than nothing.
      loop: {
        ...block,
        delay: -3,
        rest: 2,
        times: 4,
        channels: [{ field: "scale", points: [{ at: 0, value: 1, ease: { kind: "hold" } }] }],
      },
    };
    const reopened = (value: unknown) => {
      const text = encodeProject(
        masked((clip) => (clip.motion = value as ClipMotion)),
        "1.0.0",
        new Date(0),
      );
      expect(JSON.parse(text).version).toBe(10);
      return decodeProject(text).clips.c!.motion;
    };
    expect(reopened(motion)).toEqual(motion);
    const cut = { before: 3, after: 0 };
    expect(reopened({ ...motion, cut })).toEqual({ ...motion, cut });
    const held = { ...motion, cut, held: true };
    expect(reopened(held)).toEqual(held);
    expect(reopened({ ...motion, cut: { before: -1 } })).toEqual(motion);
    const curved = { ...motion.in, ease: { kind: "value", x1: 0, v1: 0, x2: 1, v2: 0 } };
    expect(reopened({ ...motion, in: curved })).toEqual({ loop: motion.loop });
    for (const broken of [{ in: curved, cut, held: true }, { sideways: motion.in }, "slide"]) {
      expect(reopened(broken)).toBeUndefined();
    }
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
          track = writeKey(track, t, trackValue(track, t));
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

  it("saves version 11 only for an animated text, and a broken animation is ignored, not fatal", () => {
    const fade = {
      id: "a",
      preset: "fade",
      when: "start",
      by: "letter",
      order: "forward",
      overlap: 0.5,
      duration: S,
      delay: 0,
      channels: [{ field: "opacity", away: 0 }],
      ease: { kind: "linear" },
    };
    const text = (animations?: unknown[]) =>
      masked((clip) => (clip.props = animations ? { animations } : {}));
    expect(versionOf(text())).toBe(2);
    expect(versionOf(text([]))).toBe(2);
    const animated = text([fade, { id: "b", when: "sideways" }, null]);
    expect(versionOf(animated)).toBe(11);
    expect(playable(reopened(animated).clips.c!.props.animations)).toEqual([fade]);
  });
});

describe("fills of older files", () => {
  const S = 1_000_000;
  /** Written out: files up to version 8 left it out, so it may never become another one. */
  const OLD_DEFAULT: Gradient = {
    type: "linear",
    angle: 0,
    stops: [
      { at: 0, color: "#f2a385", opacity: 1 },
      { at: 1, color: "#8cc4f0", opacity: 1 },
    ],
  };
  const GRADIENT: Gradient = {
    type: "radial",
    angle: 30,
    stops: [
      { at: 0, color: "#112233", opacity: 0.5 },
      { at: 0.4, color: "#445566", opacity: 1 },
      { at: 1, color: "#778899", opacity: 1 },
    ],
  };
  const keys = [
    { id: "k1", t: 0, value: "#ff0000", ease: { kind: "bezier", x1: 0.3, y1: 0, x2: 0.7, y2: 1 } },
    { id: "k2", t: S, value: "#00ff00", smooth: true },
    { id: "k3", t: 2 * S, value: "#0000ff", smooth: true },
  ];
  const colors = { blend: "color", before: "loop", after: "pingpong", keys };
  const types = { blend: "step", keys: [{ id: "k", t: 0, value: "gradient" }] };

  /** What a file of version 8 with this in its document opens as. */
  const open = (parts: object) =>
    decodeProject(
      file((json) => {
        json.version = 8;
        Object.assign(json.document as object, parts);
      }),
    );
  const clip = (kind: string, props: unknown, animation?: unknown) => ({
    id: "c",
    trackId: "t",
    kind,
    start: 0,
    sourceIn: 0,
    duration: 3 * S,
    props,
    ...(animation !== undefined && { animation }),
  });
  const opened = (kind: string, props: unknown, animation?: unknown) =>
    open({ clips: { c: clip(kind, props, animation) } }).clips.c!;
  const style = (props: object) => ({
    id: "s",
    compositionId: "c",
    name: "Style",
    color: "blue",
    props,
    position: { x: 0, y: 0 },
  });

  it("a text's fill becomes one value", () => {
    const partial = { type: GRADIENT.type, stops: GRADIENT.stops };
    const cases: [object, object][] = [
      [
        { type: "gradient", color: "#ff0000", gradient: GRADIENT, opacity: 0.5 },
        { paint: GRADIENT, opacity: 0.5 },
      ],
      [{ type: "color", color: "#ff0000", gradient: GRADIENT }, { paint: "#ff0000" }],
      [{ color: "#ff0000" }, { paint: "#ff0000" }],
      [{ type: "gradient" }, { paint: OLD_DEFAULT }],
      [{ type: "gradient", gradient: partial }, { paint: { ...GRADIENT, angle: 0 } }],
      [{ opacity: 0.5 }, { opacity: 0.5 }],
    ];
    for (const [fill, now] of cases) {
      expect(opened("text", { text: "Hi", fill }).props).toEqual({ text: "Hi", fill: now });
      const styles = { s: style({ size: 9, fill }) };
      expect(open({ subtitleStyles: styles }).subtitleStyles!.s).toEqual(
        style({ size: 9, fill: now }),
      );
    }
    expect(opened("text", { fill: { gradient: GRADIENT } }).props).toEqual({});
  });

  it("a solid's fill becomes one value, on a clip and in the library", () => {
    const partial = { type: GRADIENT.type, stops: GRADIENT.stops };
    const cases: [object, object][] = [
      [{ fillType: "gradient", color: "#ff0000", gradient: GRADIENT }, { fill: GRADIENT }],
      [{ fillType: "color", color: "#ff0000", gradient: GRADIENT }, { fill: "#ff0000" }],
      [{ color: "#ff0000" }, { fill: "#ff0000" }],
      [{ color: "#ff0000", fillType: "gradient" }, { fill: OLD_DEFAULT }],
      // A solid stored only the members of its gradient that aren't the default's.
      [
        { color: "#ff0000", fillType: "gradient", gradient: partial },
        { fill: { ...GRADIENT, angle: 0 } },
      ],
    ];
    for (const [old, now] of cases) {
      expect(opened("solid", { width: 5, height: 6, ...old }).props).toEqual({
        width: 5,
        height: 6,
        ...now,
      });
      const solids = { a: { id: "a", name: "A", binId: "b", ...old } };
      expect(open({ solids }).solids).toEqual({ a: { id: "a", name: "A", binId: "b", ...now } });
    }
    expect(opened("solid", { gradient: GRADIENT }).props).toEqual({});
  });

  it("keys on a color become keys on the fill", () => {
    const paints = { ...colors, blend: "paint" };
    expect(opened("text", { fill: { type: "color" } }, { "fill.color": colors })).toEqual(
      clip("text", {}, { "fill.paint": paints }),
    );
    expect(opened("solid", { color: "#ff0000" }, { color: colors })).toEqual(
      clip("solid", { fill: "#ff0000" }, { fill: paints }),
    );
    // Other kinds of clip may have a color of their own.
    const other = clip("junk", { color: "#ff0000", fillType: "gradient" }, { color: colors });
    expect(open({ clips: { c: other } }).clips.c).toEqual(other);
  });

  it("drops keys on a color that didn't show, and on the type", () => {
    const size = { blend: "number", keys: [{ id: "k", t: 0, value: 5 }] };
    const hidden = opened(
      "text",
      { fill: { type: "gradient", gradient: GRADIENT } },
      { "fill.color": colors, "fill.type": types, size },
    );
    expect(hidden).toEqual(clip("text", { fill: { paint: GRADIENT } }, { size }));
    expect(opened("solid", { fillType: "gradient" }, { color: colors, fillType: types })).toEqual(
      clip("solid", { fill: OLD_DEFAULT }),
    );
    expect(opened("solid", {}, { color: colors, fillType: types }).animation).toEqual({
      fill: { ...colors, blend: "paint" },
    });
  });

  it("never breaks on a fill or keys of another shape", () => {
    expect(opened("text", { fill: { type: "gradient", gradient: 3 } }).props).toEqual({
      fill: { paint: OLD_DEFAULT },
    });
    expect(opened("text", { fill: { color: 3 } }).props).toEqual({});
    expect(opened("text", { fill: { color: "#ff0000" } }, "abc").animation).toBeUndefined();
    expect(opened("text", {}, { "fill.color": null, "fill.type": 3 }).animation).toBeUndefined();
    expect(opened("constructor", { color: "#ff0000" }).props).toEqual({ color: "#ff0000" });
    const damaged = [
      null,
      { clips: 3 },
      { clips: { c: null } },
      { clips: { c: clip("text", null) } },
      { solids: { a: 3 } },
      { subtitleStyles: { s: null } },
    ];
    for (const parts of damaged) {
      const text = file((json) => {
        json.version = 8;
        json.document = parts && { ...(json.document as object), ...parts };
      });
      expect(codeOf(text), JSON.stringify(parts)).toBe("workspace.damaged");
    }
  });

  it("a fill that can't be drawn goes back to the default, and the file opens", () => {
    const unstopped = { type: GRADIENT.type, angle: GRADIENT.angle };
    for (const broken of [{}, { ...GRADIENT, stops: 3 }, unstopped, "red", 5, null]) {
      const project: ProjectState = {
        ...document,
        clips: {
          a: clip("text", { size: 9, fill: { paint: broken, opacity: 0.5 } }) as unknown as Clip,
          b: clip("solid", { width: 5, fill: broken }) as unknown as Clip,
          c: clip("text", { fill: broken === null ? 3 : "red" }) as unknown as Clip,
        },
        solids: { l: { id: "l", name: "L", fill: broken as never } },
        subtitleStyles: { s: style({ fill: { paint: broken, opacity: 1 } }) as never },
      };
      const now = decodeProject(encodeProject(project, "1.0.0", new Date(0)));
      expect(now.clips.a!.props).toEqual({ size: 9, fill: { opacity: 0.5 } });
      expect(now.clips.b!.props).toEqual({ width: 5 });
      expect(now.clips.c!.props).toEqual({});
      expect(now.solids.l!.fill).toBe("#000000");
      expect(now.subtitleStyles!.s!.props).toEqual({ fill: { opacity: 1 } });
    }
  });

  it("saves a fill as version 9, and reads it back the same", () => {
    const version = (project: ProjectState) =>
      (JSON.parse(encodeProject(project, "1.0.0", new Date(0))) as { version: number }).version;
    const old = [
      { clips: { c: clip("text", { fill: { color: "#ff0000" } }) } },
      { clips: { c: clip("solid", { fillType: "gradient" }) } },
      { clips: { c: clip("text", {}, { "fill.color": colors }) } },
      { solids: { a: { id: "a", name: "A", color: "#ff0000" } } },
      { subtitleStyles: { s: style({ fill: { type: "color", color: "#ff0000", opacity: 1 } }) } },
    ];
    for (const parts of old) {
      const project = open(parts);
      expect(version(project), JSON.stringify(parts)).toBe(9);
      expect(decodeProject(encodeProject(project, "1.0.0", new Date(0)))).toEqual(project);
    }
    const none = open({ clips: { c: clip("text", { fill: { type: "color", opacity: 0.5 } }) } });
    expect(version(none)).toBe(2);
    expect(version(open({ clips: { c: clip("constructor", {}) } }))).toBe(2);
  });
});
