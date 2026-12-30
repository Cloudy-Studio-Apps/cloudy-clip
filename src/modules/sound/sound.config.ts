/** The numbers the volume lines work with. */
export const soundConfig = {
  line: {
    /** How far apart the points of a curved stretch are, in px. */
    samplePx: 8,
    /** How far to each side of a key or a jump the line is read too, in px, so a jump is upright. */
    stepPx: 0.01,
    /** Least distance between the jumps a line is read at, in px: closer ones can't be told apart. */
    jumpGapPx: 1,
  },
} as const;
