import { describe, expect, it } from "vitest";
import {
  DEFAULT_SOUND,
  KEY_PATHS,
  dbToLinear,
  rampTimeAt,
  seedProject,
  type Clip,
  type KeyEase,
  type KeyTrack,
  type MediaAsset,
  type ProjectState,
} from "@/modules/project";
import { mixdown as mixdownWithMix } from "./mixdown";

const media = (id: string): MediaAsset => ({
  id,
  name: `${id}.mp4`,
  path: `/${id}.mp4`,
  kind: "video",
  size: 1,
});

const clip = (id: string, trackId: string, extra: Partial<Clip> = {}): Clip => ({
  id,
  trackId,
  kind: "media",
  mediaId: "m",
  start: 0,
  sourceIn: 0,
  duration: 4_000_000,
  props: {},
  ...extra,
});

/** The segments of a mixdown; the mix has its own tests. */
const mixdown = (...args: Parameters<typeof mixdownWithMix>) => mixdownWithMix(...args).segments;

const everything = { start: 0, duration: 10_000_000 };
const sounds = () => true;

function project(clips: Clip[], muted = false): ProjectState {
  const state = seedProject({
    tracks: {
      a1: {
        id: "a1",
        kind: "audio",
        name: "A1",
        clipIds: clips.filter((c) => c.trackId === "a1").map((c) => c.id),
        muted,
        hidden: false,
      },
    },
    clips: Object.fromEntries(clips.map((c) => [c.id, c])),
    media: { m: media("m"), n: media("n") },
  });
  return state;
}

describe("mixdown", () => {
  const fast = { rate: 2, pitchCorrection: true, reversed: false };

  it("gives a clip at 2x its time in the file and its rate", () => {
    const state = project([clip("a", "a1", { sourceIn: 1_000_000, speed: fast })]);
    const window = { start: 1_000_000, duration: 2_000_000 };
    expect(mixdown(state, "c1", window, sounds)[0]).toMatchObject({
      from: 3_000_000,
      duration: 2_000_000,
      speed: 2,
    });
  });

  it("says when a clip's pitch moves with its speed", () => {
    const speed = { ...fast, pitchCorrection: false };
    const state = project([clip("a", "a1", { speed })]);
    expect(mixdown(state, "c1", everything, sounds)[0]).toMatchObject({ keepPitch: false });
  });

  it("reads a reversed clip's stretch from its earliest moment in the file", () => {
    const speed = { rate: 1, pitchCorrection: true, reversed: true };
    const state = project([clip("a", "a1", { speed })]);
    const window = { start: 1_000_000, duration: 1_000_000 };
    expect(mixdown(state, "c1", window, sounds)[0]).toMatchObject({
      from: 2_000_000,
      reversed: true,
    });
  });

  it("adds no speed at 1x", () => {
    const state = project([clip("a", "a1")]);
    const [segment] = mixdown(state, "c1", everything, sounds);
    expect(segment).not.toHaveProperty("speed");
    expect(segment).not.toHaveProperty("keepPitch");
  });

  it("leaves out disabled clips", () => {
    const state = project([clip("a", "a1", { disabled: true })]);
    expect(mixdown(state, "c1", everything, sounds)).toEqual([]);
  });

  it("places a clip at its timeline time and file offset", () => {
    const state = project([clip("a", "a1", { start: 1_000_000, sourceIn: 2_000_000 })]);
    expect(mixdown(state, "c1", everything, sounds)).toEqual([
      {
        path: "/m.mp4",
        at: 1_000_000,
        from: 2_000_000,
        duration: 4_000_000,
        track: 0,
        fadeIn: 0,
        fadeOut: 0,
      },
    ]);
  });

  it("a clip at -6 dB exports at half gain with its own fades", () => {
    const sound = { ...DEFAULT_SOUND, volumeDb: -6, fadeIn: 500_000, fadeOut: 250_000 };
    const [segment] = mixdown(project([clip("a", "a1", { sound })]), "c1", everything, sounds);
    expect(segment!.gain).toBeCloseTo(0.501, 3);
    expect(segment).toMatchObject({ fadeIn: 500_000, fadeOut: 250_000 });
  });

  it("leaves out muted tracks, at any depth", () => {
    expect(mixdown(project([clip("a", "a1")], true), "c1", everything, sounds)).toEqual([]);
    const state = withPlacement(project([]), { innerMuted: true });
    expect(mixdown(state, "c1", everything, sounds)).toEqual([]);
  });

  it("offsets sound inside a placed composition by its own in-point", () => {
    const state = withPlacement(project([]), { innerMuted: false });
    expect(mixdown(state, "c1", everything, sounds)).toEqual([
      {
        path: "/n.mp4",
        at: 2_000_000,
        from: 1_000_000,
        duration: 2_000_000,
        track: 0,
        fadeIn: 0,
        fadeOut: 0,
      },
    ]);
  });

  it("doesn't fade a clip into a disabled neighbour, as the preview doesn't", () => {
    const left = clip("l", "a1", { disabled: true });
    const right = clip("r", "a1", { start: 3_000_000 });
    const state = project([left, right]);
    state.junctions.j = {
      id: "j",
      kind: "dissolve",
      trackId: "a1",
      leftClipId: "l",
      rightClipId: "r",
      duration: 1_000_000,
      props: {},
    };
    expect(mixdown(state, "c1", everything, sounds)).toMatchObject([{ fadeIn: 0 }]);
  });

  it("gives clips under a junction an equal-power crossfade", () => {
    const left = clip("l", "a1");
    const right = clip("r", "a1", { start: 3_000_000 });
    const state = project([left, right]);
    state.junctions.j = {
      id: "j",
      kind: "dissolve",
      trackId: "a1",
      leftClipId: "l",
      rightClipId: "r",
      duration: 1_000_000,
      props: {},
    };
    const [a, b] = mixdown(state, "c1", everything, sounds);
    expect(a).toMatchObject({ at: 0, fadeIn: 0, fadeOut: 1_000_000 });
    expect(b).toMatchObject({ at: 3_000_000, fadeIn: 1_000_000, fadeOut: 0 });
  });

  it("cuts a segment to the export range", () => {
    const state = project([clip("a", "a1", { sourceIn: 500_000 })]);
    const range = { start: 1_000_000, duration: 2_000_000 };
    expect(mixdown(state, "c1", range, sounds)).toEqual([
      {
        path: "/m.mp4",
        at: 0,
        from: 1_500_000,
        duration: 2_000_000,
        track: 0,
        fadeIn: 0,
        fadeOut: 0,
      },
    ]);
  });

  it("skips files without sound", () => {
    const state = project([clip("a", "a1")]);
    expect(mixdown(state, "c1", everything, () => false)).toEqual([]);
  });

  it("gives a keyed clip a gain envelope", () => {
    const animation: Clip["animation"] = {
      "sound.volumeDb": {
        blend: "number",
        keys: [
          { id: "k1", t: 0, value: 0 },
          { id: "k2", t: 4_000_000, value: -12 },
        ],
      },
    };
    const [segment] = mixdown(project([clip("a", "a1", { animation })]), "c1", everything, sounds);
    expect(segment!.gainEnvelope!.at(0)!.value).toBeCloseTo(1);
    expect(segment!.gainEnvelope!.at(-1)!.value).toBeCloseTo(dbToLinear(-12));
    expect(segment!.gainEnvelope!.at(-1)!.at).toBe(4_000_000);
    expect(segment).not.toHaveProperty("gain");
  });

  it("samples a segment that starts partway into a clip from that point", () => {
    const animation: Clip["animation"] = {
      "sound.pan": {
        blend: "number",
        keys: [
          { id: "k3", t: 0, value: -1 },
          { id: "k4", t: 4_000_000, value: 1 },
        ],
      },
    };
    const window = { start: 2_000_000, duration: 2_000_000 };
    const [segment] = mixdown(project([clip("a", "a1", { animation })]), "c1", window, sounds);
    expect(segment!.panEnvelope![0]!.value).toBeCloseTo(0);
    expect(segment!.panEnvelope!.at(-1)!.value).toBeCloseTo(1);
  });

  it("cuts a ramped clip's sound into tempo steps that cover it", () => {
    const ramp: KeyTrack = {
      blend: "number",
      shared: true,
      min: 0.1,
      max: 10,
      keys: [
        { id: "r1", t: 0, value: 1 },
        { id: "r2", t: 4_000_000, value: 4 },
      ],
    };
    const ramped = clip("a", "a1", {
      sourceIn: 1_000_000,
      duration: rampTimeAt(ramp, 0, 4_000_000),
      speed: { rate: 2, pitchCorrection: true, reversed: false },
      animation: { [KEY_PATHS.speed]: ramp },
    });
    const rampedProject = project([ramped]);
    const range = { start: 300_000, duration: 10_000_000 };
    const [segment] = mixdown(rampedProject, "c1", range, sounds);
    const steps = segment!.tempoSteps!;
    expect(steps.reduce((sum, s) => sum + s.duration, 0)).toBe(segment!.duration);
    expect(steps[0]!.speed).toBeLessThan(steps.at(-1)!.speed);
    // The first step starts where the segment does in the file; the stored rate isn't the speed.
    expect(steps[0]!.from).toBe(segment!.from);
    expect(segment).not.toHaveProperty("speed");
  });

  it("keeps a short fade's key points on a long clip", () => {
    const animation: Clip["animation"] = {
      "sound.volumeDb": {
        blend: "number",
        keys: [
          { id: "k1", t: 60_000_000, value: 0 },
          { id: "k2", t: 60_300_000, value: -24 },
        ],
      },
    };
    const long = clip("a", "a1", { duration: 120_000_000, animation });
    const window = { start: 0, duration: 120_000_000 };
    const [segment] = mixdown(lengthened(project([long])), "c1", window, sounds);
    const points = segment!.gainEnvelope!;
    expect(points.find((p) => p.at === 60_000_000)?.value).toBeCloseTo(1);
    expect(points.find((p) => p.at === 60_300_000)?.value).toBeCloseTo(dbToLinear(-24));
    expect(points.at(-1)!.value).toBeCloseTo(dbToLinear(-24));
  });

  it("gives a long clip with a short ramp few tempo steps, still covering it", () => {
    const ramp: KeyTrack = {
      blend: "number",
      shared: true,
      min: 0.1,
      max: 10,
      keys: [
        { id: "r1", t: 30_000_000, value: 1 },
        { id: "r2", t: 31_000_000, value: 2 },
      ],
    };
    const long = clip("a", "a1", {
      duration: rampTimeAt(ramp, 0, 120_000_000),
      animation: { [KEY_PATHS.speed]: ramp },
    });
    const range = { start: 0, duration: long.duration };
    const [segment] = mixdown(lengthened(project([long])), "c1", range, sounds);
    const steps = segment!.tempoSteps!;
    expect(steps.length).toBeLessThanOrEqual(6);
    expect(steps.reduce((sum, s) => sum + s.duration, 0)).toBe(segment!.duration);
    expect(steps[0]).toMatchObject({ from: 0, duration: 30_000_000, speed: 1 });
    expect(steps.at(-1)!.speed).toBeCloseTo(2);
  });

  it("steps the tempo where a value curve moves between equal speed keys", () => {
    const stepsWith = (ease: KeyEase) => {
      const ramp: KeyTrack = {
        blend: "number",
        shared: true,
        min: 0.1,
        max: 10,
        keys: [
          { id: "r1", t: 0, value: 1, ease },
          { id: "r2", t: 4_000_000, value: 1 },
        ],
      };
      const ramped = clip("a", "a1", {
        duration: rampTimeAt(ramp, 0, 4_000_000),
        animation: { [KEY_PATHS.speed]: ramp },
      });
      const [segment] = mixdown(project([ramped]), "c1", everything, sounds);
      const steps = segment!.tempoSteps!;
      expect(steps.reduce((sum, s) => sum + s.duration, 0)).toBe(segment!.duration);
      return steps;
    };
    const moving = stepsWith({ kind: "value", x1: 0.3, v1: 1, x2: 0.7, v2: 1 });
    expect(moving.length).toBeGreaterThan(1);
    expect(Math.max(...moving.map((s) => s.speed))).toBeGreaterThan(1.5);
    expect(stepsWith({ kind: "linear" })).toHaveLength(1);
  });

  it("carries each segment's track index and the mix of every audio track and the master", () => {
    const state = project([clip("a", "a1"), clip("b", "a3")]);
    state.tracks.a3 = { ...state.tracks.a1!, id: "a3", name: "A3", clipIds: ["b"] };
    state.tracks.a1!.clipIds = ["a"];
    state.tracks.a1!.mix = { volumeDb: -6, pan: 0.5 };
    state.compositions.c1!.trackOrder = ["a1", "a3"];
    state.compositions.c1!.mix = { master: { volumeDb: 6 }, activeMix: "a" };
    const { segments, mix } = mixdownWithMix(state, "c1", everything, sounds);
    expect(segments.map((segment) => segment.track)).toEqual([0, 1]);
    expect(mix.tracks).toHaveLength(2);
    expect(mix.tracks[0]!.gain).toBeCloseTo(dbToLinear(-6), 6);
    expect(mix.tracks[0]!.pan).toBe(0.5);
    expect(mix.tracks[1]).toEqual({ gain: 1, pan: 0 });
    expect(mix.master.gain).toBeCloseTo(dbToLinear(6), 6);
  });

  it("carries the effects that work, a duck listening by track index", () => {
    const state = project([clip("a", "a1"), clip("b", "a3")]);
    state.tracks.a3 = { ...state.tracks.a1!, id: "a3", name: "A3", clipIds: ["b"] };
    state.tracks.a1!.clipIds = ["a"];
    state.compositions.c1!.trackOrder = ["a1", "a3"];
    const params = {
      thresholdDb: -18,
      ratio: 4,
      attackMs: 20,
      releaseMs: 250,
      kneeDb: 9,
      makeupDb: 0,
    };
    const flat = DEFAULT_SOUND.eq.bands.map((band) => ({ ...band, on: false }));
    state.tracks.a3.mix = {
      volumeDb: 0,
      pan: 0,
      effects: [
        { id: "e1", on: true, kind: "compressor", params },
        {
          id: "e2",
          on: false,
          kind: "gate",
          thresholdDb: -40,
          ratio: 2,
          attackMs: 1,
          releaseMs: 9,
        },
        { id: "e3", on: true, kind: "denoise", amountDb: 12, floorDb: -50 },
        { id: "e4", on: true, kind: "eq", bands: flat },
        {
          id: "e5",
          on: true,
          kind: "duck",
          listensTo: ["a1", "gone"],
          depthDb: -12,
          attackMs: 20,
          releaseMs: 300,
        },
      ],
    };
    state.compositions.c1!.mix = {
      master: {
        volumeDb: 0,
        effects: [{ id: "e6", on: true, kind: "limiter", ceilingDb: -1, releaseMs: 50 }],
      },
      activeMix: "a",
    };
    const { mix } = mixdownWithMix(state, "c1", everything, sounds);
    expect(mix.tracks[0]).toEqual({ gain: 1, pan: 0 });
    expect(mix.tracks[1]!.effects).toEqual([
      { kind: "compressor", params },
      { kind: "duck", listensTo: [0], depthDb: -12, attackMs: 20, releaseMs: 300 },
    ]);
    expect(mix.master.effects).toEqual([{ kind: "limiter", ceilingDb: -1, releaseMs: 50 }]);
  });

  it("gives the master its pan and line, and a gain of 0 when muted", () => {
    const state = project([clip("a", "a1")]);
    const volumeLine: KeyTrack = {
      blend: "number",
      min: -60,
      max: 12,
      keys: [
        { id: "l1", t: 0, value: 0 },
        { id: "l2", t: 2_000_000, value: -20 },
      ],
    };
    state.compositions.c1!.mix = { master: { volumeDb: -6, pan: 0.5, volumeLine }, activeMix: "a" };
    const { mix } = mixdownWithMix(state, "c1", everything, sounds);
    expect(mix.master.pan).toBe(0.5);
    expect(mix.master.gainEnvelope![0]!.value).toBeCloseTo(dbToLinear(-6), 6);
    expect(mix.master.gainEnvelope!.at(-1)!.value).toBeCloseTo(dbToLinear(-26), 6);
    state.compositions.c1!.mix.master.muted = true;
    const muted = mixdownWithMix(state, "c1", everything, sounds).mix.master;
    expect(muted.gain).toBe(0);
    expect(muted.gainEnvelope).toBeUndefined();
  });

  it("gives a track with a volume line a gain envelope from the export range's start", () => {
    const state = project([clip("a", "a1")]);
    state.tracks.a1!.mix = {
      volumeDb: -6,
      pan: 0,
      volumeLine: {
        blend: "number",
        min: -60,
        max: 12,
        keys: [
          { id: "l1", t: 1_000_000, value: 0 },
          { id: "l2", t: 3_000_000, value: -20 },
        ],
      },
    };
    const window = { start: 2_000_000, duration: 2_000_000 };
    const { mix } = mixdownWithMix(state, "c1", window, sounds);
    const points = mix.tracks[0]!.gainEnvelope!;
    // Halfway down the line, plus the fader's -6 dB offset, at the export's first moment.
    expect(points[0]!.at).toBe(0);
    expect(points[0]!.value).toBeCloseTo(dbToLinear(-16), 6);
    // The key at 3 s is 1 s into the export; the line holds after it.
    expect(points.find((point) => point.at >= 1_000_000)!.value).toBeCloseTo(dbToLinear(-26), 6);
    expect(points.at(-1)).toMatchObject({ at: 2_000_000 });
    expect(points.at(-1)!.value).toBeCloseTo(dbToLinear(-26), 6);
  });

  it("keeps a jump a jump where a line loops, and on the way back of a ping-pong", () => {
    const levels = (after: "loop" | "pingpong", keys: [number, number][], at: number) => {
      const state = project([clip("a", "a1")]);
      state.tracks.a1!.mix = {
        volumeDb: 0,
        pan: 0,
        volumeLine: {
          blend: "number",
          after,
          keys: keys.map(([t, value], i) => ({ id: `l${i}`, t, value, ease: { kind: "hold" } })),
        },
      };
      const { mix } = mixdownWithMix(state, "c1", { start: 0, duration: 4_000_000 }, sounds);
      const points = mix.tracks[0]!.gainEnvelope!;
      const next = points.findIndex((point) => point.at > at);
      // The stretch with the jump: how long it lasts, and the level it ends on.
      return [points[next]!.at - points[next - 1]!.at, points[next]!.value];
    };
    const turn = levels("loop", [[0, 0], [1_000_000, -20]], 1_000_000); // prettier-ignore
    expect(turn[0]).toBeLessThanOrEqual(2_000);
    expect(turn[1]).toBeCloseTo(1, 6);
    const back = levels("pingpong", [[0, 0], [600_000, -20], [1_000_000, -20]], 1_400_000); // prettier-ignore
    expect(back[0]).toBeLessThanOrEqual(2_000);
    expect(back[1]).toBeCloseTo(1, 6);
  });

  it("sounds an inner clip through the outer track, with the inner track's mix folded in", () => {
    const state = withPlacement(project([]), { innerMuted: false });
    state.tracks.a2!.mix = { volumeDb: -6, pan: 0.25 };
    state.tracks.a1!.mix = { volumeDb: -3, pan: -0.5 };
    state.clips.inner!.sound = { ...DEFAULT_SOUND, pan: 0.5 };
    const { segments, mix } = mixdownWithMix(state, "c1", everything, sounds);
    expect(segments).toHaveLength(1);
    expect(segments[0]!.track).toBe(0);
    expect(segments[0]!.gain).toBeCloseTo(dbToLinear(-6), 6);
    expect(segments[0]!.pan).toBeCloseTo(0.75, 6);
    // The outer track's own mix is the bus's, applied once there.
    expect(mix.tracks).toHaveLength(1);
    expect(mix.tracks[0]!.gain).toBeCloseTo(dbToLinear(-3), 6);
  });

  it("folds an inner track's volume line into its clips, on the inner composition's clock", () => {
    const state = withPlacement(project([]), { innerMuted: false });
    state.tracks.a2!.mix = {
      volumeDb: -6,
      pan: 0,
      volumeLine: {
        blend: "number",
        min: -60,
        max: 12,
        keys: [
          { id: "l1", t: 1_000_000, value: 0 },
          { id: "l2", t: 3_000_000, value: -20 },
        ],
      },
    };
    const { segments, mix } = mixdownWithMix(state, "c1", everything, sounds);
    // The placement plays c2 from 1 s at 2 s: the segment covers c2's 1 s to 3 s.
    const points = segments[0]!.gainEnvelope!;
    expect(segments[0]).not.toHaveProperty("gain");
    expect(points[0]).toMatchObject({ at: 0 });
    expect(points[0]!.value).toBeCloseTo(dbToLinear(-6), 6);
    expect(points.find((point) => point.at === 1_000_000)!.value).toBeCloseTo(dbToLinear(-16), 6);
    expect(points.at(-1)).toMatchObject({ at: 2_000_000 });
    expect(points.at(-1)!.value).toBeCloseTo(dbToLinear(-26), 6);
    // The outer track has no line: its bus keeps a plain level.
    expect(mix.tracks[0]).not.toHaveProperty("gainEnvelope");
  });

  it("sends a track to its group by index, and a muted group's tracks are left out", () => {
    const state = project([clip("a", "a1"), clip("b", "a3")]);
    state.tracks.a3 = { ...state.tracks.a1!, id: "a3", name: "A3", clipIds: ["b"] };
    state.tracks.a1!.clipIds = ["a"];
    state.tracks.a3.mix = { volumeDb: 0, pan: 0, busId: "dialogue" };
    state.compositions.c1!.trackOrder = ["a1", "a3"];
    const music = { id: "music", name: "Music", volumeDb: 0, muted: true };
    const dialogue = { id: "dialogue", name: "Dialogue", volumeDb: -6, muted: false };
    state.compositions.c1!.mix = {
      master: { volumeDb: 0 },
      buses: [music, dialogue],
      activeMix: "a",
    };
    const heard = mixdownWithMix(state, "c1", everything, sounds);
    expect(heard.mix.tracks[0]).toEqual({ gain: 1, pan: 0 });
    expect(heard.mix.tracks[1]).toEqual({ gain: 1, pan: 0, bus: 1 });
    expect(heard.mix.buses).toHaveLength(2);
    expect(heard.mix.buses[1]!.gain).toBeCloseTo(dbToLinear(-6), 6);
    expect(heard.mix.buses[0]).toEqual({ gain: 1, muted: true });
    // Sent to the muted group, A3 sounds nowhere: its clips are left out.
    state.tracks.a3.mix = { volumeDb: 0, pan: 0, busId: "music" };
    const muted = mixdownWithMix(state, "c1", everything, sounds);
    expect(muted.segments.map((segment) => segment.track)).toEqual([0]);
  });

  it("folds an inner group's volume and mute into the clips of its tracks", () => {
    const state = withPlacement(project([]), { innerMuted: false });
    state.tracks.a2!.mix = { volumeDb: -6, pan: 0, busId: "inner" };
    const group = { id: "inner", name: "Inner", volumeDb: -6, muted: false };
    state.compositions.c2!.mix = { master: { volumeDb: 0 }, buses: [group], activeMix: "a" };
    const { segments, mix } = mixdownWithMix(state, "c1", everything, sounds);
    expect(segments[0]!.gain).toBeCloseTo(dbToLinear(-12), 6);
    // The open composition has no groups: the inner one isn't a bus here.
    expect(mix.buses).toEqual([]);
    state.compositions.c2!.mix = {
      master: { volumeDb: 0 },
      buses: [{ ...group, muted: true }],
      activeMix: "a",
    };
    expect(mixdown(state, "c1", everything, sounds)).toEqual([]);
  });

  it("leaves a clip without keys as it was", () => {
    const [segment] = mixdown(project([clip("a", "a1")]), "c1", everything, sounds);
    expect(segment).not.toHaveProperty("gainEnvelope");
    expect(segment).not.toHaveProperty("panEnvelope");
  });
});

/** The project with a composition long enough for a long clip. */
function lengthened(state: ProjectState) {
  state.compositions.c1!.duration = 200_000_000;
  return state;
}

/** Puts composition `c2`, 5 s long with one 4 s sound clip of `n`, at 2 s of `c1` from its 1 s. */
function withPlacement(state: ProjectState, { innerMuted }: { innerMuted: boolean }) {
  const inner = clip("inner", "a2", { mediaId: "n", duration: 3_000_000 });
  state.compositions.c2 = {
    ...state.compositions.c1!,
    id: "c2",
    duration: 5_000_000,
    trackOrder: ["a2"],
  };
  state.tracks.a2 = {
    id: "a2",
    compositionId: "c2",
    kind: "audio",
    name: "A2",
    clipIds: ["inner"],
    muted: innerMuted,
    hidden: false,
  };
  state.clips.inner = inner;
  state.clips.place = clip("place", "a1", {
    kind: "composition",
    mediaId: undefined,
    compositionRef: "c2",
    start: 2_000_000,
    sourceIn: 1_000_000,
    duration: 2_000_000,
  });
  state.tracks.a1!.clipIds = ["place"];
  return state;
}
