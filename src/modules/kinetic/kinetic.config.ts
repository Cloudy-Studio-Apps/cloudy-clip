/** The numbers and words of the kinetic module: each preset's values, the length of a new animation, labels. */
import { secondsToMicros } from "@/core";
import type { TextOrder, TextUnit, TextWhen } from "@/modules/text";

export const kineticConfig = {
  /** A new start or end: at least `least`, at most the share `most` of its clip. */
  length: { least: secondsToMicros(0.2), most: 0.4 },
  /** Which movement of a preset each time to play at takes. */
  movements: { start: "edge", end: "edge", loop: "loop" } satisfies Record<
    TextWhen,
    "edge" | "loop"
  >,
  /** The curve of an edge preset each time to play at takes. */
  sides: { start: "in", end: "out" },
  /**
   * The starts and ends: `each` is how long one piece takes, the rest where it comes from (`x`, `y`,
   * `spread` in font sizes, `rotation` in degrees, `opacity` and `scale` factors). `shown` is the share
   * of the way at which it is fully opaque.
   */
  edges: {
    typewriter: { overlap: 0, each: secondsToMicros(0.045), shown: 0.001 },
    fade: { overlap: 0.7, each: secondsToMicros(0.35) },
    rise: { overlap: 0.6, each: secondsToMicros(0.5), y: 0.6 },
    /** `y` in heights of the line's band. */
    reveal: { overlap: 0.7, each: secondsToMicros(0.6), y: 1 },
    slide: { overlap: 0.75, each: secondsToMicros(0.45), x: -0.8 },
    pop: { overlap: 0.6, each: secondsToMicros(0.4), scale: 0, shown: 0.25 },
    drop: { overlap: 0.7, each: secondsToMicros(0.7), y: -1.5, shown: 0.3 },
    spin: { overlap: 0.7, each: secondsToMicros(0.6), rotation: -90, scale: 0.4, shown: 0.5 },
    zoom: { overlap: 0.6, each: secondsToMicros(0.45), scale: 2.2 },
    tracking: { overlap: 1, each: secondsToMicros(0.9), spread: 0.35 },
  },
  /** The loops: `each` is one turn. */
  loops: {
    wave: { overlap: 0, each: secondsToMicros(1.6), y: -0.15 },
    pulse: { overlap: 0.4, each: secondsToMicros(1.2), scale: 1.12 },
    /** It turns about a point above the letter (`pivotY`, a share of its height from its center). */
    swing: { overlap: 0.5, each: secondsToMicros(2), rotation: 8, pivotY: -0.5 },
    /** Each value goes through its `steps`, evenly in time, times how far it goes. */
    jitter: {
      overlap: 0,
      each: secondsToMicros(0.4),
      x: 0.03,
      y: 0.03,
      rotation: 3,
      steps: {
        x: [0, 1, -0.6, 0.3, -1, 0],
        y: [0, -0.5, 1, -1, 0.4, 0],
        rotation: [0, -1, 0.5, 1, -0.7, 0],
      },
    },
  },
  /** What a person reads for each unit, order and time to play at. */
  units: { letter: "Letter", word: "Word", line: "Line", all: "All" } satisfies Record<
    TextUnit,
    string
  >,
  orders: {
    forward: "Forward",
    backward: "Backward",
    middle: "From middle",
    edges: "From edges",
    random: "Random",
  } satisfies Record<TextOrder, string>,
  whens: { start: "Start", end: "End", loop: "Loop" } satisfies Record<TextWhen, string>,
} as const;
