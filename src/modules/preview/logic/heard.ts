import type { HeardState } from "../preview.types";

/** How long after a start or a seek an element's lead is learned. */
const LEARN_MS = 500;
/** How much each frame moves the lead learned: it averages out the 40 ms steps WebKitGTK reports in. */
const LEARN_WEIGHT = 0.1;
/** This close to the end of the file, the reported position says nothing more. */
const END_SECONDS = 0.05;

/**
 * Where a playing sound element is heard, and how far ahead of that it reports (its lead).
 * WebKitGTK reports what it has decoded, not what it plays, for an element in the Web Audio graph:
 * about a second ahead at 1x, and the end of the file a second early. An element can't be past
 * where it started plus the time since, so whatever it reports beyond that is its lead. One behind
 * is really late, and stays so. At the end of the file only the time since the start tells.
 */
export function heardPosition(state: HeardState): { position: number; lead: number } {
  const { reported, duration, start, lead, now, rate } = state;
  const sinceMs = now - start.at;
  const furthest = start.position + (sinceMs / 1000) * rate;
  if (reported >= duration - END_SECONDS) return { position: Math.min(furthest, duration), lead };
  if (sinceMs >= LEARN_MS) return { position: reported - lead, lead };
  const ahead = reported - furthest;
  const learned = Math.max(0, lead > 0 ? lead + (ahead - lead) * LEARN_WEIGHT : ahead);
  return { position: reported - learned, lead: learned };
}
