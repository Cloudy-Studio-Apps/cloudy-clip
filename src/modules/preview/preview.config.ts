/** The numbers the preview module works with. */
export const previewConfig = {
  gpu: {
    /**
     * The most data textures a context keeps. Every key a run binds is touched, so the cap only has
     * to hold one frame's keys (visible clips × corrections × curve, warper and LUT tables) to never
     * upload twice per frame; 256 is many times that, about 16 MB of curve tables at most.
     */
    kept: 256,
  },
  /** Clips in space: how their pictures are painted and sampled. */
  card: {
    /** The most and the least px a picture is painted with for each output px, however close or far it is. */
    most: 2,
    least: 0.125,
    /** How many sizes a picture has between one and twice as large, so moving it doesn't resize it each frame. */
    steps: 4,
    /** Samples across and down one pixel. */
    taps: 4,
    /** Where a card that passes the viewer is cut to measure it, in output px from them: a little past
     * `projectConfig.space.near`, so rounding never leaves the cut behind it. */
    front: 2,
  },
  /** The canvases a clip's picture is redrawn on (`clipMixes`, clips in space). A larger one is drawn smaller, never cut. */
  clipMix: {
    /** The longest side, in px: what common graphics cards take as a texture. */
    side: 8192,
    /** The most px in one: the least any webview gives a canvas (iOS). */
    pixels: 4096 * 4096,
  },
} as const;
