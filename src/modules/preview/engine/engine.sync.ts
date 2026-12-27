import { createLogger } from "@/core";
import { MAX_DRIFT_SECONDS, driftSeek } from "../logic/drift";
import { heardPosition } from "../logic/heard";
import type { Slot } from "./engine.types";

const log = createLogger("preview.engine");

/** A ramp's rate moves every frame; a smaller change than this isn't worth setting. */
export const RAMP_RATE_STEP = 0.01;

/**
 * A sound started this close to the end of its file (seconds at 1x) is seeked as it starts:
 * WebKitGTK decodes it to the end at once, and a plain `play()` then goes back to the beginning.
 */
const LAST_STRETCH = 1.5;

/**
 * Keeps the element on the clock: plays/pauses it and seeks only when needed. `rate` is the
 * clip's rate now; on a ramp (`ramped`) it is set only when it moved by more than 0.01.
 */
export function syncSlot(
  slot: Slot,
  desired: number,
  playing: boolean,
  rate = 1,
  ramped = false,
): void {
  const element = slot.element;
  // Loading a file puts it back to 1, so this is checked every time.
  const step = ramped ? RAMP_RATE_STEP : 0;
  if (rate > 0 && Math.abs(element.playbackRate - rate) > step) {
    element.playbackRate = rate;
    // WebKitGTK drops what it had decoded and goes on from where it reports.
    if (!element.paused) markStart(slot, element.currentTime);
  }
  const drift = Math.abs(element.currentTime - desired);

  if (playing) {
    const target = driftSeek({
      current: heardNow(slot, rate),
      desired,
      duration: element.duration,
      seekTarget: slot.seekTarget,
      sinceSeekMs: performance.now() - slot.lastSeekAt,
      seekCost: slot.seekCost,
      rate,
    });
    if (target !== null) seekSlot(slot, target);
    if (element.paused) {
      if (slot.kind === "audio" && target === null) {
        // Ended early: its last second is still sounding, and `play()` would start it over.
        if (element.ended && slot.start) return;
        if (element.duration - element.currentTime < LAST_STRETCH * rate) seekSlot(slot, desired);
        else markStart(slot, element.currentTime);
      }
      element.play().catch((error: unknown) => {
        // A pause or a new file aborting play() is routine (an element at its end restarts and is
        // paused when its clip ends): only a refusal of autoplay with sound is retried muted, and
        // only for sound. A picture is never muted: WebKitGTK stops a muted <video> that isn't on
        // the page, and stopping one while it starts crashes the web process (see README.md).
        if (!(error instanceof DOMException) || error.name !== "NotAllowedError") return;
        if (slot.kind === "video" || element.muted) return;
        log.warn("Playback with sound was blocked; playing muted", error);
        element.muted = true;
        element.play().catch(() => undefined);
      });
    }
    return;
  }

  if (!element.paused) element.pause();
  // A seek before the metadata can present frame 0 as if it were the target; `loadeddata` redraws.
  if (element.readyState < HTMLMediaElement.HAVE_METADATA) return;
  // While paused, aim for frame accuracy (half a frame at 60 fps).
  const pendingSeek =
    slot.seekTarget !== null && Math.abs(slot.seekTarget - desired) < MAX_DRIFT_SECONDS;
  if (drift > 0.008 && !pendingSeek) seekSlot(slot, desired);
}

/** Notes where an element starts to be heard from now; its lead is learned again. */
export function markStart(slot: Slot, position: number): void {
  slot.start = { position, at: performance.now() };
  slot.lead = 0;
}

/** Where an element is: for a sound playing (or in its last second), where it is heard. */
function heardNow(slot: Slot, rate: number): number {
  const { element, kind, start, lead } = slot;
  const reported = element.currentTime;
  if (kind !== "audio" || !start || (element.paused && !element.ended)) return reported;
  const now = performance.now();
  const heard = heardPosition({ reported, duration: element.duration, start, lead, now, rate });
  slot.lead = heard.lead;
  return heard.position;
}

/** Seeks an element and remembers it, so the same seek isn't issued every frame. */
export function seekSlot(slot: Slot, to: number): void {
  slot.seekTarget = to;
  slot.lastSeekAt = performance.now();
  slot.seeks += 1;
  slot.presented = false;
  markStart(slot, to);
  slot.element.currentTime = to;
}
