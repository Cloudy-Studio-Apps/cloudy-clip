/** The numbers and names the timeline's panel, gestures and commands work with. */
export const timelineConfig = {
  header: {
    /** Width of the track header column, in px. */
    width: 148,
    /** Its width on a sound-scope timeline, in px. */
    soundWidth: 164,
  },
  rows: {
    /** Height of the toolbar at the top of the panel, in px. */
    toolbar: 34,
    /** Least height of the row of tabs under it, in px: a scrollbar in it makes it taller. */
    tabs: 31,
    /** Height of the ruler, in px. */
    ruler: 28,
    /** Height of the marks row under the ruler on a sound-scope timeline (markers, the loop), in px. */
    marks: 20,
    /** Height of the context row under the ruler on a subtitle-scope timeline, in px. */
    context: 44,
  },
  /** Height of a track's lane by the track's kind, in px. */
  lane: { video: 64, audio: 44 },
  /** How many frames an arrow key moves the playhead, alone and with Shift. */
  step: { frames: 1, shiftFrames: 10 },
  snap: {
    /** Pointer distance (px) within which edits snap to edges and the playhead. */
    px: 8,
    /** Pointer distance (px) within which something dragged over a lane snaps to a cut. */
    cutPx: 24,
    /** Width of the line where a drag snaps, in px. */
    lineWidth: 2,
  },
  clip: {
    /** Distance (px) from a clip edge that grabs the trim handle instead of moving the clip. */
    trimHandle: 6,
    /** A trim handle takes at most one part in this many of a narrow clip, so the middle still moves it. */
    trimShare: 4,
    /** Side of a handle that drags a length from an edge (a fade), in px (`size-2.5`). */
    lengthHandle: 10,
    /** Width of one tile of a sound clip's waveform, in px. */
    waveTile: 120,
  },
  junction: {
    /** Narrowest a junction chip is drawn, in px, so a very short one stays clickable. */
    minWidth: 28,
  },
  scroll: {
    /** Empty time kept after the last clip, so there is room to drop and drag (seconds). */
    tailSeconds: 30,
    /** Room the horizontal scrollbar takes (`data-scroll="wide"`), kept under the rows and lanes, in px. */
    scrollbar: 12,
    /** Room kept before a time that is scrolled to, and after one that counts as in view, in px. */
    margin: 40,
    /** Width of a page of clips until the panel is measured, in px. */
    pageWidth: 1200,
    /** The narrowest a page gets, in px, so a squeezed panel doesn't make a page of every step. */
    leastPageWidth: 200,
  },
  zoom: {
    /** What a timeline opens at, in px per second. */
    first: 60,
    /** The farthest out, in px per second. */
    min: 2,
    /** The farthest in, in px per second. */
    max: 400,
    /** How much a wheel step zooms per pixel of `deltaY`. */
    perWheelPixel: 0.002,
    /** How many times closer a press on the magnifier with a plus goes, and farther the other. */
    buttonFactor: 1.5,
    /** A step of the zoom slider, which runs from 0 to 1. */
    sliderStep: 0.001,
  },
  ruler: {
    /** The seconds between two labelled ticks that can be chosen from. */
    steps: [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600],
    /** Labelled ticks are kept at least this far apart, in px. */
    minLabel: 80,
    /** Minor ticks drawn between two labelled ones. */
    minorPerStep: 5,
  },
  element: {
    /** Length of a new clip of an element without a source file, in µs. */
    duration: 3_000_000,
  },
  track: {
    /** The longest name a track takes, in characters. */
    nameMax: 60,
  },
  /** Where the empty timeline's hint sits: past the header column, and from the content's top, in px. */
  emptyHint: { left: 16, top: 120 },
  create: {
    /** How far from the pointer a dragged create tile's ghost sits, in px. */
    ghostOffset: 12,
  },
  selectors: {
    /**
     * The timeline's scrolling element (`data-timeline-scroller`), set by the timeline panel. An
     * overlay finds it and `content` with `element.closest(…)`, never by counting parents.
     */
    scroller: "[data-timeline-scroller]",
    /** The content inside it: the ruler, the lanes and every `timelineOverlays` entry. */
    content: "[data-timeline-content]",
    /**
     * Where a press only chooses a time (`data-timeline-scrub`): the ruler, with the loop's handles
     * on it, and the Sound page's Scrub tool.
     */
    scrub: "[data-timeline-scrub]",
  },
} as const;
