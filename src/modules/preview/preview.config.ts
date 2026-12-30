/** The numbers the preview module works with. */
export const previewConfig = {
  /** The canvases a clip's picture is redrawn on (`clipMixes`). A larger one is drawn smaller, never cut. */
  clipMix: {
    /** The longest side, in px: what common graphics cards take as a texture. */
    side: 8192,
    /** The most px in one: the least any webview gives a canvas (iOS). */
    pixels: 4096 * 4096,
  },
} as const;
