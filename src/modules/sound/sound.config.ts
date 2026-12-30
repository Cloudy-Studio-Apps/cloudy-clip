/** The numbers the volume lines work with. */
export const soundConfig = {
  line: {
    /** Least distance between the jumps a line is read at, in px: closer ones can't be told apart. */
    jumpGapPx: 1,
  },
} as const;
