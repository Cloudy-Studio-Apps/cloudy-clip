import type { Micros } from "@/core";
import { KEY_PATHS, type EasePresetId } from "@/modules/project";

const S = 1_000_000;

/** The numbers of the motion module: the presets, the ranges of their options, and the keys a part can meet. */
export const motionConfig = {
  /** Where a clip comes from or goes to: its way out of the frame (x to the right, y down), and its name. */
  directions: {
    left: { x: -1, y: 0, label: "Left" },
    right: { x: 1, y: 0, label: "Right" },
    up: { x: 0, y: -1, label: "Top" },
    down: { x: 0, y: 1, label: "Bottom" },
    upLeft: { x: -1, y: -1, label: "Top left" },
    upRight: { x: 1, y: -1, label: "Top right" },
    downLeft: { x: -1, y: 1, label: "Bottom left" },
    downRight: { x: 1, y: 1, label: "Bottom right" },
  },
  /** The shared groups a clip's element must take for it to have motion. */
  needs: ["transform", "composite"],
  /** The options that are factors of a preset's own numbers. */
  factors: {
    distance: { min: 0.1, max: 1.5, step: 0.05 },
    amount: { min: 0.2, max: 3, step: 0.1 },
  },
  /** What those are in a new part. */
  defaults: { distance: 1, amount: 1 },
  /** What "Add to it" takes: size as a factor, turn in degrees. */
  add: { size: { min: 0, max: 3 }, turn: { min: -360, max: 360 } },
  /** An Out's curve by its In's, where it isn't `otherwise`: what swings on arrival winds up to leave. */
  leaves: {
    otherwise: "in",
    overshoot: "anticipate",
    spring: "anticipate",
    bounce: "anticipate",
  } satisfies Partial<Record<EasePresetId | "otherwise", EasePresetId>>,
  /**
   * How far each In starts, at a distance or amount of 1. x and y are shares of the frame, rotation
   * degrees. `shown` is the share of the way at which it is fully opaque.
   */
  moves: {
    fade: { duration: (0.5 * S) as Micros },
    /** A whole frame: whatever rests inside the frame is then all out of it. */
    slide: { duration: (0.6 * S) as Micros, direction: "left", x: 1, y: 1 },
    rise: { duration: (0.6 * S) as Micros, direction: "down", x: 0.086, y: 0.1375 },
    pop: { duration: (0.45 * S) as Micros, shown: 0.25 },
    spring: { duration: S as Micros, shown: 0.25 },
    /** How much larger than its size, as a share of it. */
    zoom: { duration: (0.5 * S) as Micros, grow: 1.5 },
    drop: { duration: (0.9 * S) as Micros, y: -1 },
    spin: { duration: (0.7 * S) as Micros, rotation: -180, shown: 1 / 3 },
  },
  /** One turn of each loop, and how far it goes at an amount of 1, in the units of `moves`. */
  loops: {
    pulse: { duration: S as Micros, grow: 0.09 },
    float: { duration: (2.4 * S) as Micros, y: -0.0275 },
    sway: { duration: (2 * S) as Micros, rotation: 7 },
    turn: { duration: (4 * S) as Micros, rotation: 360 },
    /** It goes from side to side `cycles` times while it rocks once. */
    shake: { duration: (0.35 * S) as Micros, x: 0.00625, cycles: 2, rotation: 2 },
    blink: { duration: S as Micros, opacity: 0.15, at: 0.5 },
  },
  /** A sine wave as curves: from rest to its first top, from top to top, and from the last one to rest. */
  wave: {
    leave: { kind: "bezier", x1: 0.326, y1: 0.5121, x2: 0.638, y2: 1 },
    between: { kind: "bezier", x1: 0.3642, y1: 0, x2: 0.6358, y2: 1 },
    arrive: { kind: "bezier", x1: 0.362, y1: 0, x2: 0.674, y2: 0.4879 },
  },
  /** The fields whose keys move what a part moves. */
  keyPaths: [
    KEY_PATHS.x,
    KEY_PATHS.y,
    KEY_PATHS.scale,
    "transform.scaleX",
    "transform.scaleY",
    KEY_PATHS.rotation,
    "composite.opacity",
  ],
} as const;
