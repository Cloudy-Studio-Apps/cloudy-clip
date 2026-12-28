/** The numbers of the path module: its line on the canvas and drawing a new path. */
export const pathConfig = {
  line: {
    /** Width of the band along the line that takes a press, in screen px. */
    hitWidth: 14,
    /** How near the line a double click adds a point, in output px. */
    addReach: 24,
    /** Widths of the line drawn and of a handle's arm, in screen px. */
    width: 1.5,
    stemWidth: 1,
  },
  draw: {
    /** How far a freehand fit may stray from the stroke, in screen px. */
    fit: 4,
    /** How near the first point a pen click closes the path, in screen px. */
    close: 8,
    /** Pen points nearer to each other than this are one (a double click stacks two), in output px. */
    apart: 1,
    /** How far the pointer goes before a press is a drag, in px. */
    dragFrom: 3,
    /** Width of the line being drawn, in screen px. */
    lineWidth: 2,
  },
  progress: {
    /** The farthest Progress takes a clip before and past the path, as a share of it. */
    min: -10,
    max: 10,
    /** A step of its slider, which runs over the path (0 to 1). */
    step: 0.001,
  },
} as const;
