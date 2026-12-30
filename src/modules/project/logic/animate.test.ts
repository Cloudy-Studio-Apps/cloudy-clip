import { freeze, produce } from "immer";
import { describe, expect, it } from "vitest";
import { IDENTITY_TRANSFORM, clipTransform } from "../project.geometry";
import type { Clip, Gradient, KeyTrack, KeyValue, Keyframe, Paint } from "../project.types";
import { animatedClip, isStill, keyMoments, keyProgress, trackValue } from "./animate";
import { keyTrackSchema } from "./keys.schema";

const S = 1_000_000;

const track = (keys: Partial<Keyframe>[], rest: Partial<KeyTrack> = {}): KeyTrack => ({
  blend: "number",
  keys: keys.map((k, i) => ({ id: `k${i}`, t: 0, value: 0, ...k })),
  ...rest,
});

describe("trackValue", () => {
  it("blends numbers, and holds outside the keys", () => {
    const t = track([
      { t: S, value: 0 },
      { t: 3 * S, value: 100 },
    ]);
    expect(trackValue(t, 2 * S)).toBeCloseTo(50);
    expect(trackValue(t, 0)).toBe(0);
    expect(trackValue(t, 9 * S)).toBe(100);
  });

  it("blends colors per channel", () => {
    const t = track(
      [
        { t: 0, value: "#000000" },
        { t: S, value: "#ffffff" },
      ],
      { blend: "color" },
    );
    expect(trackValue(t, S / 2)).toBe("#808080");
  });

  it("keeps an overshooting color within its channels", () => {
    const color = (y: number) =>
      track(
        [
          { t: 0, value: "#000000", ease: { kind: "bezier", x1: 0.3, y1: y, x2: 0.7, y2: y } },
          { t: S, value: "#ffffff" },
        ],
        { blend: "color" },
      );
    expect(trackValue(color(4), S / 2)).toBe("#ffffff");
    expect(trackValue(color(-4), S / 2)).toBe("#000000");
  });

  it("steps enums to the left key", () => {
    const t = track(
      [
        { t: 0, value: "normal" },
        { t: S, value: "screen" },
      ],
      { blend: "step" },
    );
    expect(trackValue(t, S - 1)).toBe("normal");
    expect(trackValue(t, S)).toBe("screen");
  });

  it("clamps an overshoot to the range", () => {
    const ease = { kind: "bezier", x1: 0.34, y1: 3, x2: 0.64, y2: 1 } as const;
    const t = track(
      [
        { t: 0, value: 0, ease },
        { t: S, value: 1 },
      ],
      { min: 0, max: 1 },
    );
    expect(trackValue(t, S / 2)).toBe(1);
  });

  it("loops and ping-pongs after the last key", () => {
    const keys = [
      { t: 0, value: 0 },
      { t: S, value: 100 },
    ];
    expect(trackValue(track(keys, { after: "loop" }), 1.5 * S)).toBeCloseTo(50);
    expect(trackValue(track(keys, { after: "pingpong" }), 1.25 * S)).toBeCloseTo(75);
  });

  it("mixes plain values by their shape, and holds when the shapes differ", () => {
    const half = (from: KeyValue, to: KeyValue) =>
      trackValue(track([{ value: from }, { t: S, value: to }], { blend: "mix" }), S / 2);
    expect(
      half({ a: 0, c: "#000000", list: [0, 10] }, { a: 10, c: "#ffffff", list: [10, 20] }),
    ).toEqual({ a: 5, c: "#808080", list: [5, 15] });
    expect(half([0, 0], [10, 10, 10])).toEqual([0, 0]);
    expect(half({ a: 0 }, { b: 10 })).toEqual({ a: 0 });
  });

  it("keeps a bounded mix between its keys", () => {
    const ease = { kind: "bezier", x1: 0.3, y1: 3, x2: 0.7, y2: 3 } as const;
    const keys = [
      { value: [0], ease },
      { t: S, value: [10] },
    ];
    expect(trackValue(track(keys, { blend: "mix", bounded: true }), S / 2)).toEqual([10]);
    expect(trackValue(track(keys, { blend: "mix" }), S / 2)).not.toEqual([10]);
  });

  it("adds up on both sides with offset", () => {
    const t = track([{ value: 0 }, { t: S, value: 100 }], { before: "offset", after: "offset" });
    expect(trackValue(t, 2.5 * S)).toBeCloseTo(250);
    expect(trackValue(t, -0.5 * S)).toBeCloseTo(-50);
    expect(trackValue(t, S)).toBe(100);
  });

  it("plays loop and ping-pong before the first key", () => {
    const keys = [{ value: 0 }, { t: S, value: 100 }];
    expect(trackValue(track(keys, { before: "loop" }), -0.25 * S)).toBeCloseTo(75);
    expect(trackValue(track(keys, { before: "pingpong" }), -0.25 * S)).toBeCloseTo(25);
  });

  it("wraps past its range instead of stopping", () => {
    // 100 more on every lap: 3700 at 37 s.
    const at = (t: number, rest: Partial<KeyTrack>) =>
      trackValue(
        track([{ value: 0 }, { t: S, value: 100 }], {
          min: -3600,
          max: 3600,
          before: "offset",
          after: "offset",
          ...rest,
        }),
        t,
      );
    expect(at(37 * S, { wrap: 360 })).toBeCloseTo(3340);
    expect(at(-37 * S, { wrap: 360 })).toBeCloseTo(-3340);
    expect(at(36 * S, { wrap: 360 })).toBe(3600);
    expect(at(37 * S, {})).toBe(3600);
  });

  it("reads two keys on one time", () => {
    const t = track([
      { value: 0 },
      { t: S, value: 10 },
      { t: S, value: 50 },
      { t: 2 * S, value: 100 },
    ]);
    expect(trackValue(t, S)).toBe(50);
    expect(trackValue(t, S - 1)).toBeCloseTo(10, 4);
    expect(trackValue(t, 1.5 * S)).toBe(75);
  });
});

describe("keyMoments", () => {
  it("lists the repeats on both sides and the jumps of steps", () => {
    const keys = [
      { value: 0, ease: { kind: "steps", count: 4 } as const },
      { t: S, value: 100 },
    ];
    const once = keyMoments(track(keys), -5 * S, 5 * S);
    expect(once).toEqual([0, 250_000, 500_000, 750_000, S]);
    expect(once.map((t) => trackValue(track(keys), t))).toEqual([0, 25, 50, 75, 100]);

    const both = track(keys, { before: "loop", after: "pingpong" });
    expect(keyMoments(both, -S / 2, 0)).toEqual([-500_000, -250_000, 0]);
    // Going back, a jump shows 1 µs after its mirrored time: until then the later value holds.
    const back = keyMoments(both, S, 2 * S);
    expect(back).toEqual([S, 1_250_001, 1_500_001, 1_750_001, 2 * S]);
    expect(back.slice(1).map((t) => trackValue(both, t))).toEqual([50, 25, 0, 0]);
    expect(back.slice(1, 4).map((t) => trackValue(both, t - 1))).toEqual([75, 50, 25]);
  });

  it("lists the jump of a hold", () => {
    const held = (at: number, value: number) =>
      track([{ ease: { kind: "hold", at } }, { t: S, value }], { after: "pingpong" });
    const jumping = held(0.25, 100);
    const moments = keyMoments(jumping, 0, 2 * S);
    expect(moments).toEqual([0, 250_000, S, 1_750_001, 2 * S]);
    expect(moments.map((t) => trackValue(jumping, t))).toEqual([0, 100, 100, 0, 0]);
    expect([249_999, 1_750_000].map((t) => trackValue(jumping, t))).toEqual([0, 100]);
    expect(isStill(jumping, 0)).toBe(false);
    expect(isStill(held(0.25, 0), 0)).toBe(true);
    // At once: the first key's own value is only there before it.
    const atOnce = held(0, 100);
    expect([-1, 0, S, 2 * S].map((t) => trackValue(atOnce, t))).toEqual([0, 100, 100, 100]);
  });
});

describe("animatedClip", () => {
  it("gives back the same object for a clip with no animation", () => {
    const clip: Clip = {
      id: "c",
      start: 0,
      duration: S,
      sourceIn: 0,
      trackId: "t",
      kind: "x",
      props: {},
    };
    expect(animatedClip(clip, 0)).toBe(clip);
  });

  it("writes shared and nested values, and leaves the saved clip alone", () => {
    const clip: Clip = {
      id: "c",
      start: 0,
      duration: S,
      sourceIn: 0,
      trackId: "t",
      kind: "x",
      props: { outline: { width: 1 } },
      animation: {
        "transform.x": track([{ t: 0, value: 50 }], { shared: true }),
        "outline.width": track([{ t: 0, value: 9 }]),
      },
    };
    const now = animatedClip(clip, 0);
    expect(clipTransform(now)).toEqual({ ...IDENTITY_TRANSFORM, x: 50 });
    expect(now.props.outline).toEqual({ width: 9 });
    expect(clip.transform).toBeUndefined();
    expect(clip.props.outline).toEqual({ width: 1 });
  });

  it("a value's own track wins over the whole it sits in, and the stored key is untouched", () => {
    const points = { p1: { x: 0, y: 0 }, p2: { x: 5, y: 5 } };
    const clip: Clip = {
      id: "c",
      start: 0,
      duration: S,
      sourceIn: 0,
      trackId: "t",
      kind: "x",
      props: {},
      animation: {
        // Listed first, so the order of the record can't be what decides.
        "masks.m.shape.points.p1.x": track([{ value: 9 }], { shared: true }),
        "masks.m.shape.points": track([{ value: points }], { shared: true, blend: "mix" }),
      },
    };
    const now = animatedClip(freeze(clip, true), 0);
    expect(now.masks).toEqual({
      m: { shape: { points: { p1: { x: 9, y: 0 }, p2: { x: 5, y: 5 } } } },
    });
    expect(points).toEqual({ p1: { x: 0, y: 0 }, p2: { x: 5, y: 5 } });
  });

  it("reads a draft's tracks as they are now, not as first read", () => {
    const clip: Clip = {
      id: "c",
      start: 0,
      duration: S,
      sourceIn: 0,
      trackId: "t",
      kind: "x",
      props: {},
      animation: { size: track([{ value: 1 }]) },
    };
    produce(clip, (draft) => {
      expect(animatedClip(draft, 0).props.size).toBe(1);
      draft.animation!.size = track([{ value: 2 }]);
      expect(animatedClip(draft, 0).props.size).toBe(2);
    });
    // A plain record holding draft tracks must not be kept either.
    const next = produce(clip, (draft) => {
      draft.animation = { ...draft.animation, other: track([{ value: 3 }]) };
      expect(animatedClip(draft, 0).props.size).toBe(1);
    });
    expect(animatedClip(next, 0).props).toEqual({ size: 1, other: 3 });
  });
});

describe("a paint", () => {
  const gradient = (colors: string[], type: Gradient["type"] = "linear"): Gradient => ({
    type,
    angle: 90,
    stops: colors.map((color, i) => ({ at: i / (colors.length - 1), color, opacity: 1 })),
  });
  const paints = (a: Paint, b: Paint, ease?: Keyframe["ease"]) =>
    track(
      [
        { t: 0, value: a as KeyValue, ease },
        { t: S, value: b as KeyValue },
      ],
      { blend: "paint" },
    );
  /** The channels of a gradient's color at a place along it. */
  const colorAt = ({ stops }: Gradient, x: number) => {
    const i = Math.max(
      1,
      stops.findIndex((stop) => stop.at >= x),
    );
    const [from, to] = [stops[i - 1]!, stops[i]!];
    const p = (x - from.at) / (to.at - from.at);
    return [1, 3, 5].map((c) => {
      const channel = (hex: string) => parseInt(hex.slice(c, c + 2), 16);
      return channel(from.color) + (channel(to.color) - channel(from.color)) * p;
    });
  };

  it("blends two colors as a color track does", () => {
    expect(trackValue(paints("#000000", "#ffffff"), S / 2)).toBe("#808080");
  });

  it("gives a color the shape of the gradient beside it, only while read", () => {
    const to = gradient(["#0000ff", "#00ff00"]);
    const t = paints("#ff0000", to);
    expect(trackValue(t, S / 4)).toEqual(gradient(["#bf0040", "#bf4000"]));
    expect(trackValue(t, 0)).toBe("#ff0000");
    expect(trackValue(t, S)).toEqual(to);
  });

  it("matches unlike stop counts without changing either end", () => {
    const two = gradient(["#000000", "#ffffff"]);
    const three = gradient(["#ff0000", "#00ff00", "#0000ff"]);
    const t = paints(two, three);
    for (const [at, own] of [
      [1, two],
      [S - 1, three],
    ] as const) {
      const read = trackValue(t, at) as unknown as Gradient;
      for (const x of [0, 0.25, 0.5, 0.75, 1]) {
        colorAt(own, x).forEach((channel, c) => {
          expect(Math.abs(colorAt(read, x)[c]! - channel)).toBeLessThanOrEqual(1);
        });
      }
    }
  });

  it("keeps an elastic ease inside the bar", () => {
    const t = paints(
      gradient(["#000000", "#ffffff"]),
      gradient(["#ff0000", "#00ff00", "#0000ff"]),
      {
        kind: "named",
        name: "elastic",
      },
    );
    for (let i = 0; i < 50; i++) {
      // The graph draws the progress, so it holds where the fill does.
      expect(keyProgress(t, (i * S) / 50).progress).toBeLessThanOrEqual(1);
      for (const { at, opacity } of (trackValue(t, (i * S) / 50) as unknown as Gradient).stops) {
        for (const n of [at, opacity]) {
          expect(n).toBeGreaterThanOrEqual(0);
          expect(n).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it("changes type at the next key", () => {
    const t = paints(gradient(["#000000", "#ffffff"]), gradient(["#000000", "#ffffff"], "radial"));
    expect(trackValue(t, S - 1)).toMatchObject({ type: "linear" });
    expect(trackValue(t, S)).toMatchObject({ type: "radial" });
  });

  it("keeps the first shape through a curve that passes the next key early", () => {
    const from = gradient(["#000000", "#ffffff"]);
    const to = gradient(["#ff0000", "#00ff00"], "radial");
    const t = paints(from, to, { kind: "named", name: "elastic" });
    for (let i = 1; i <= 50; i++) {
      expect(trackValue(t, (i * S) / 51)).toMatchObject({ type: "linear" });
    }
    expect(trackValue(t, S)).toEqual(to);
  });

  it("takes the next shape whole where the curve jumps", () => {
    const to = gradient(["#ff0000", "#00ff00"], "radial");
    const t = paints(gradient(["#000000", "#ffffff"]), to, { kind: "hold", at: 0 });
    expect(trackValue(t, 1)).toEqual(to);
  });

  it("is only played with paints and curves of progress", () => {
    const playable = (t: KeyTrack) => keyTrackSchema.safeParse(t).success;
    expect(playable(paints("#000000", gradient(["#000000", "#ffffff"])))).toBe(true);
    expect(playable(paints("#000000", "red"))).toBe(false);
    expect(playable(paints("#000000", { type: "linear" } as Gradient))).toBe(false);
    const value = { kind: "value", x1: 0.3, v1: 1, x2: 0.7, v2: 1 } as const;
    expect(playable(paints("#000000", "#ffffff", value))).toBe(false);
  });
});
