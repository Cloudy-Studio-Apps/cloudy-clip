/** The numbers of the space module. */
export const spaceConfig = {
  /** Where the group and its section stand: after Transform (900), before Composite (910). */
  order: 905,
  depth: {
    /** Where the Depth slider ends either way, and its step, in output px. */
    slider: 2000,
    step: 10,
  },
} as const;
