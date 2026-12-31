/** The numbers and words of the kinetic module: each preset's values, the length of a new animation, labels. */
import { secondsToMicros } from "@/core";
import type { TextOrder, TextUnit, TextWhen } from "@/modules/text";

export const kineticConfig = {
  /** The section of the Animation tab: before the clip's own In, Loop and Out. */
  section: { id: "kinetic.section", order: -1 },
  /** The words of the section. */
  panel: {
    title: "Text animations",
    add: "Add",
    mixed: "Mixed",
    pick: "When it plays",
    empty: "Make the words move by letter, word or line",
    others: "Other animations differ between these clips",
    play: (name: string) => `Play ${name}`,
    remove: (name: string) => `Remove ${name}`,
  },
  /** What a row of the list says it moves by. */
  summaries: {
    letter: "By letter",
    word: "By word",
    line: "By line",
    all: "All together",
  } satisfies Record<TextUnit, string>,
  /**
   * The rows of an animation: their names, and for a slider what it covers and what can be typed
   * (`most`), as shown.
   */
  rows: {
    when: { label: "When" },
    by: { label: "By" },
    order: { label: "Order" },
    overlap: { label: "Overlap", range: { min: 0, max: 100, step: 1, unit: "%" } },
    duration: {
      label: "Length",
      turn: "One turn",
      range: { min: 0.1, max: 5, step: 0.05, most: 60, unit: "s" },
    },
    delay: {
      label: "Waits",
      early: "Leaves early",
      range: { min: 0, max: 3, step: 0.05, most: 60, unit: "s" },
    },
    ease: { label: "Feel" },
    rest: { label: "Rest", range: { min: 0, max: 3, step: 0.1, most: 60, unit: "s" } },
  },
  /** The tiles of Add. */
  tile: {
    words: "Abc",
    /** The clip the sample is made for: long, so nothing is shortened. */
    clip: secondsToMicros(10),
    /** Where the still picture stands, as a share of the animation. */
    still: 0.45,
    /** Seconds a start or an end rests before and after it plays. */
    hold: 0.7,
    /** The share of the canvas the words are fitted in. */
    fill: 0.6,
    /** A fill whose lightness, 0 to 1, is under this is dark. */
    dark: 0.4,
    /**
     * What a tile is painted on, by the lightness of the words: each theme's stage is as light or as
     * dark as the theme, its foreground the other way round.
     */
    grounds: {
      light: "bg-stage! [[data-appearance=light]_&]:bg-foreground!",
      dark: "bg-foreground! [[data-appearance=light]_&]:bg-stage!",
    },
    /** What `usePreviewTile` is asked for: the movement goes by the seconds played; under 0 is still. */
    times: { loopSeconds: 1, hold: 0, still: -1 },
  },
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
    middle: "From the middle",
    edges: "From the edges",
    random: "Random",
  } satisfies Record<TextOrder, string>,
  whens: { start: "Start", end: "End", loop: "Loop" } satisfies Record<TextWhen, string>,
} as const;
