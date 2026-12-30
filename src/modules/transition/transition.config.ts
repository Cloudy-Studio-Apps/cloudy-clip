/** The numbers the transition module works with. */
export const transitionConfig = {
  /** A preset's thumbnail on its tile. */
  thumbnail: {
    /** The canvas, in px (16:9). */
    width: 96,
    height: 54,
    /** Seconds one hover loop lasts. */
    loopSeconds: 1.6,
    /** Share of the loop held at the start and at the end, so each picture is seen before it changes. */
    hold: 0.12,
    /** Progress shown while the tile is not hovered. */
    still: 0.5,
  },
  /**
   * Room some looks need around a clip alone, as a share of its size: how far Glitch throws its slices
   * and Ripple bends its edges.
   */
  reach: { glitch: 0.18, ripple: 0.06 },
} as const;
