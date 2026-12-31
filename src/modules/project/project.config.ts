import type { Micros } from "@/core";
import type { EasePresetId, Gradient, MotionField, ProjectFormat } from "./project.types";

/** Named here because `ease.maxHeight` is its inverse. */
const FLAT_CHANGE = 0.0001;

/** The numbers the project module works with: curves, keys, speed ramps, sound sampling, motion paths, clips in space, and In, Out and Loop. */
export const projectConfig = {
  /** Format of what has no composition to take one from: vertical full HD, for short-form video. */
  format: { width: 1080, height: 1920, fps: 30 } as ProjectFormat,
  frames: {
    /** A time this close to a frame is on it (µs): frame times are rounded to whole ones. */
    slack: 1 as Micros,
  },
  gradient: {
    /** The fewest and the most stops a gradient has; keep with the kit's `kitConfig.gradient.stops`. */
    stops: { least: 2, most: 8 },
    /** The most degrees an angle goes, either way: ten turns; keep with `kitConfig.gradient.maxAngle`. */
    maxAngle: 3600,
    /** What two colors are matched as when blended: neither has a shape of its own. */
    flat: {
      type: "linear",
      angle: 0,
      stops: [
        { at: 0, color: "#000000", opacity: 1 },
        { at: 1, color: "#000000", opacity: 1 },
      ],
    } as Gradient,
  },
  ease: {
    /** The preset the first key of a new animation gets, unless its field says another (`firstEase`). */
    first: "ease" satisfies EasePresetId,
    /** The narrowest part of a `curve`: it needs some width to be solved. Small, so cuts stay exact. */
    minPart: 0.000001,
    /** The most parts a `curve` has, so a project stays small. */
    maxParts: 16,
    /** Under this much of the move, one bezier is too flat to scale its handles back to 0..1. */
    flatChange: FLAT_CHANGE,
    /** A curve with a height outside these is tall: it keeps its size when its keys' change is another. */
    tallBelow: -1,
    /** See `tallBelow`. Every preset fits between the two. */
    tallAbove: 2,
    /**
     * The tallest a `curve` may be when a value that isn't a number changes next to it: such a value has
     * no change to measure its size by, and the shape would throw it far away.
     */
    maxHeight: 1 / FLAT_CHANGE,
    /** Under this, a change is only rounding: a half has no height left to scale its parts by, and
     * handles around it make a `value` curve, since the value doesn't change. */
    zeroChange: 1e-9,
    /** Rounding a cut may leave a handle this far past the rule that time never goes back. */
    handleSlack: 1e-9,
    /** So a jump of `steps` falls on its own time in spite of rounding. */
    stepSlack: 1e-9,
    /** Halvings that solve a bezier when reading it, which happens on every frame. */
    readSteps: 24,
    /** Halvings when cutting one: with fewer, a curve that is vertical in the middle ends up off. */
    cutSteps: 50,
    /** Decimals a handle's numbers keep: finer than a pixel, short enough to read in the project. */
    decimals: 4,
    /** How far a key's handle reaches into the segment when it is eased: the usual Ease of editors. */
    amount: 0.42,
    /** Where the handles of an even move sit, for a change of 1: thirds of the way, a straight line. */
    evenHandles: { out: { x: 1 / 3, v: 1 / 3 }, in: { x: 2 / 3, v: -1 / 3 } },
    bounce: {
      /** It counts time in these: how many the move lasts. The first fall takes one. */
      beats: 2.75,
      /** How steeply it falls, `beats` squared: the first fall covers the whole move in one beat. */
      fall: 7.5625,
      /** Its hops: the beat each ends on, the beat of its top and how far along the way the top is. */
      hops: [
        { end: 1, top: 0, height: 0 },
        { end: 2, top: 1.5, height: 0.75 },
        { end: 2.5, top: 2.25, height: 0.9375 },
        { end: 2.75, top: 2.625, height: 0.984375 },
      ],
    },
    elastic: {
      /** It counts time in these: its swings halve on each. */
      beats: 10,
      /** Beats one swing lasts. */
      swing: 3,
      /** A quarter of a swing, so it starts from its lowest point. */
      shift: 0.75,
    },
    /** The preset Spring: how many times it swings, and how fast it settles. */
    spring: { bounces: 3, decay: 5 },
    /** The preset Steps: how many jumps. */
    steps: { count: 6 },
    points: {
      /** Swings of Elastic smaller than this share of the move get no key: too small to see or grab. */
      least: 0.01,
    },
  },
  keys: {
    /** So rounding doesn't take a jump that falls on a whole microsecond to the next one (µs). */
    jumpSlack: 1e-6,
    /** Played backwards, a jump shows this much after its mirrored time, which still has the later value. */
    jumpBack: 1 as Micros,
    /** How far outside a written span its edges are held at the old level (µs). */
    spanEdge: 1 as Micros,
  },
  speed: {
    /** Cells of content a ramp's table measures: one per 1/120 s. */
    rampCell: (1_000_000 / 120) as Micros,
  },
  sound: {
    /** How sound that changes over time is read, in preview and export alike. */
    levelSampling: {
      /** How often a value is read between its keys. */
      step: 100_000 as Micros,
      /** How long before and after a key it is read too, so a jump stays one; FFmpeg's expressions
       * keep time to 10 µs, so it is longer than that. */
      edge: 1_000 as Micros,
    },
  },
  path: {
    /** Samples per segment for the length table. */
    lengthSteps: 32,
    /** How far to each side, in a segment's own `t`, a point's direction is measured. */
    tangentStep: 0.001,
    /** Places tried per segment to find the point of a path nearest to another. */
    nearestSteps: 64,
    /** Share of a stretch spent speeding up or slowing down, for a soft start or end and for turning back. */
    softShare: 0.22,
    /** The most laps in one trip. */
    maxLaps: 9,
    /** How far before its end, as a share of the lap, a place at the end of a lap stays: on it, the next
     * lap starts, and a loop is back at the path's start. Hardly seen, and more than a trip moves while
     * times round: a key's to 1 µs of its clip's own time, 1/rate µs on the timeline. */
    lapEdge: 0.001,
    /** How strongly a dragged clip keeps to its branch of the path: extra distance per share of the
     * path moved, in path lengths. */
    stay: 0.25,
    /** A freehand stroke's points closer than this to the one before are dropped, in px. */
    strokeSpacing: 0.5,
    /** The most rounds that improve a fitted curve before the stroke is split there. */
    fitRounds: 20,
    /** Those rounds are tried only when the error is under this many times the tolerance. */
    fitRetryWithin: 4,
    /** A fitted handle shorter than this share of the segment's chord is taken as a third of it. */
    fitMinHandle: 1e-6,
  },
  /** Clips in space: how they are seen, and when they count as flat. */
  space: {
    /** The viewer's field of view from the frame's top to its bottom, in degrees. */
    lens: 40,
    /** The least distance from the viewer at which a point shows, in output px. */
    near: 1,
    /** The farthest point of a card the screen is brought back to, in output px: past it is its horizon. */
    far: 1_000_000,
    /** Under this a value is 0. */
    flat: 1e-6,
    /** Under this, the cosine of the angle a card is seen at counts as seen from its edge. */
    edge: 1e-4,
  },
  motion: {
    /** The range of what a part makes of each value, stored or played: x and y are shares of the frame,
     * depth of its height, scale and opacity factors, rotation, turn and tilt degrees. A curve that swings past it stops at it. */
    ranges: {
      x: { min: -10, max: 10 },
      y: { min: -10, max: 10 },
      scale: { min: 0, max: 20 },
      rotation: { min: -3600, max: 3600 },
      opacity: { min: 0, max: 1 },
      turn: { min: -3600, max: 3600 },
      tilt: { min: -3600, max: 3600 },
      depth: { min: -10, max: 10 },
    } satisfies Record<MotionField, { min: number; max: number }>,
    /** The farthest an `origin` is from the picture's center, as a share of it: its edge. */
    reach: 0.5,
  },
} as const;
