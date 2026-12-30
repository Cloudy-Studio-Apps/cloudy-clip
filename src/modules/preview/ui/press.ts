import { flushSync } from "react-dom";
import type { PlaybackClock } from "../preview.types";

/**
 * Calls `refresh` when a press starts while it plays, before anything on the page gets it, and renders
 * what it sets at once. What follows the playhead without rendering is so up to date for the press.
 * Returns what stops it.
 */
export function onPressInPlay(playback: PlaybackClock, refresh: () => void): () => void {
  const press = () => {
    if (playback.isPlaying()) flushSync(refresh);
  };
  window.addEventListener("pointerdown", press, true);
  return () => window.removeEventListener("pointerdown", press, true);
}
