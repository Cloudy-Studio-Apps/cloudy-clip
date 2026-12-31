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
  /** The canvases a clip's picture is redrawn on (`clipMixes`). A larger one is drawn smaller, never cut. */
  clipMix: {
    /** The longest side, in px: what common graphics cards take as a texture. */
    side: 8192,
    /** The most px in one: the least any webview gives a canvas (iOS). */
    pixels: 4096 * 4096,
  },
} as const;
