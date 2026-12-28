import type { Micros } from "@/core";

/** The numbers of the media module. */
export const mediaConfig = {
  probe: {
    /** Files read at the same time. Each one holds a decoder, so keep this small. */
    concurrency: 2,
    /** How long a file may take to load or to seek (ms). */
    loadTimeoutMs: 15_000,
    /** How long a video whose size isn't known yet once it loads may take to say it (ms). */
    sizeTimeoutMs: 3_000,
    /** Width of a poster, in px. */
    posterWidth: 192,
    /** Length a still lands at on the timeline. */
    stillDuration: 5_000_000 as Micros,
    /** Size of an SVG that doesn't say, in px. */
    unsizedImage: 1024,
  },
};
