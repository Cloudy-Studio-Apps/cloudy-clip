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
   * How far some looks paint past a clip they redraw alone: Glitch's slices and split, as a share of its
   * bounds' width, and Ripple's bent edges, of their height.
   */
  reach: { glitch: 0.15, ripple: 0.035 },
  /** Dissolve's blocks: how many at most over a frame or a clip, and the smallest side one is drawn with, in px. */
  blocks: { most: 20000, least: 1 / 16 },
  /** The shortest side of an area Pixelate still cuts into blocks, in canvas px. */
  pixelate: { least: 1 },
} as const;
