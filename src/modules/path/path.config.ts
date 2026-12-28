import type { Micros } from "@/core";
import { projectConfig } from "@/modules/project";

/** The numbers of the path module: trips, their laps and delay, the shapes, the line on the canvas and drawing. */
export const pathConfig = {
  trip: {
    /** What a new trip is, and what a side made by hand becomes when a choice replaces its curve. */
    first: { leave: "soft", arrive: "soft" },
    /** When it passes the end, how far past it goes (path lengths), and when it turns back, as a share
     * of what is left. */
    overshoot: { lands: 0.86, reach: 0.034, peak: 0.35 },
    /** When it lands, and each hop: its share of what is left, and its height (path lengths). */
    bounce: {
      lands: 0.76,
      hops: [
        { width: 0.6, height: 0.053 },
        { width: 0.4, height: 0.019 },
      ],
    },
    /** The least time between its two ends, so their keys are apart in a clip of one frame too (µs). */
    apart: 1 as Micros,
  },
  /** The Path button's place among the timeline's tools. */
  tool: { order: 10 },
  /** The Path section of the inspector, and the follow group it draws. */
  section: {
    order: 910,
    /** The small drawing of a choice: its size, the room over the path's end and how far the end is
     * over the start, in px, and the points of its line. */
    choice: {
      width: 38,
      height: 26,
      margin: 4,
      rise: 21,
      samples: 48,
      lineWidth: 1.6,
      /** What an arrival does after landing is drawn this much larger than life, so it can be seen. */
      bump: 6.5,
    },
    /** Decimals of the seconds: how long a trip lasts, and when a follower leaves. */
    decimals: 2,
  },
  /** The menu's width, and the most height of its list of paths before it scrolls, in px. */
  menu: { width: 260, listHeight: 168 },
  /** A small drawing of a path in the menu, in px. */
  thumb: { width: 36, height: 30, lineWidth: 2 },
  laps: {
    /** The fewest laps of a trip that repeats (the most is `projectConfig.path.maxLaps`). */
    least: 2,
    /** What choosing a repeat starts with. */
    first: 3,
  },
  bar: {
    /** Height of the row under a clip, and of the bar's drawing in it, in px. */
    height: 20,
    /** Its place among the rows under a clip, lowest first. */
    order: 0,
    /** The shortest trip a drag leaves, or a delay in a clip without room (µs). */
    least: 300_000 as Micros,
    /** Points of a lap in the drawing of the trip. */
    samples: 100,
    /** Where the path's start is in the drawing, from the bottom, and how far over it the end is, in
     * px: the rest is room for overshoot. */
    base: 2,
    rise: 15,
    /** How wide an end or a mark is to press, in px. */
    endWidth: 14,
    /** Decimals of the seconds written on it. */
    decimals: 1,
  },
  line: {
    /** Width of the band along the line that takes a press, in screen px. */
    hitWidth: 14,
    /** How near the line a double click adds a point, in output px. */
    addReach: 24,
    /** Width of a handle's arm, in screen px. */
    stemWidth: 1,
    /** Time between two of the dots that show a trip's speed (µs). */
    dotEvery: 200_000 as Micros,
    /** The most dots: a trip longer than that many times `dotEvery` has them further apart in time. */
    mostDots: 300,
    /** Width of a dot, and of the dark rim around it, in screen px. */
    dotSize: 4,
    dotRim: 1,
    /** Length of the line a dot is drawn as, in output px: too short to see, but not 0, which webviews
     * don't draw alike. */
    dotLength: 0.1,
    /** How far under its point a label starts, in screen px. */
    labelGap: 14,
  },
  box: {
    /** Room between a path and the box around it, in output px. */
    padding: 50,
    /** The least one drag shrinks a path to, as a share of its size. */
    leastScale: 0.08,
  },
  draw: {
    /** How far a freehand fit may stray from the stroke, in screen px. */
    fit: 4,
    /** How near the first point a pen click closes the path, in screen px. */
    close: 8,
    /** Pen points nearer to each other than this are one (a double click stacks two), in output px. */
    apart: 1,
    /** Width of the line being drawn, in screen px. */
    lineWidth: 2,
  },
  delay: {
    /** What a project's first path has (µs). The project file gives it to a path without one, too. */
    first: projectConfig.path.firstDelay,
    /** Where its slider ends, the longest that can be typed, and a step (µs). */
    slider: 2_000_000 as Micros,
    most: 10_000_000 as Micros,
    step: 50_000 as Micros,
  },
  /**
   * The points of the shapes, for a frame whose short side is `width`: x, y, inX, inY and, where the
   * handle toward the next point isn't the opposite of the one before, outX, outY.
   */
  shapes: {
    width: 1080,
    line: [
      [-300, 0, -100, 0],
      [300, 0, -100, 0],
    ],
    arc: [
      [-320, 150, -60, 150, 60, -190],
      [320, 150, -60, -190, 60, 150],
    ],
    circle: [
      [0, -260, -143.6, 0],
      [260, 0, 0, -143.6],
      [0, 260, 143.6, 0],
      [-260, 0, 0, 143.6],
    ],
    wave: [
      [-360, 0, -60, 90, 70, -110],
      [-180, 0, -70, -110, 70, 110],
      [0, 0, -70, 110, 70, -110],
      [180, 0, -70, -110, 70, 110],
      [360, 0, -70, 110, 60, -90],
    ],
    loop: [
      [-380, 210, -120, 30],
      [60, 150, -190, 50],
      [230, -70, 0, 140],
      [30, -250, 130, 0],
      [-170, -70, 0, -140],
      [-20, 150, -120, -50],
      [380, 210, -140, -10],
    ],
  },
  progress: {
    /** The farthest Progress goes before and past the trip, as a share of it. */
    min: -10,
    max: 10,
    /** A step of its slider, which runs over the trip (0 to 1). */
    step: 0.001,
  },
} as const;
