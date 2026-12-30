/** The numbers the animation module works with. */
export const animationConfig = {
  /** The two sides of a key: their handles and speeds. */
  sides: {
    /** Under this share of the segment a handle has no direction of its own; a speed is set at no less. */
    leastReach: 0.001,
    /** Share of a segment over which a speed that no handle gives is measured. */
    slopeStep: 0.001,
    /** Speeds closer than this share of the greater one are the same: a key's handles are in line. */
    speedSlack: 0.0001,
    /**
     * Two lengths of a segment this close are the same, in µs of the keys' time: moving both its keys
     * alike rounds each, up to 10 on a clip ten times as fast.
     */
    sameLength: 20,
    /**
     * How far each way a clip's clock is timed for its pace, in µs. Its times are whole, so not too
     * short.
     */
    paceStep: 20_000,
  },
} as const;
