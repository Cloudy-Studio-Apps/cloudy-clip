import type { Micros } from "@/core";

/**
 * The line under Delay. `short` names the followers that have no room to leave on time; `moved` says
 * some bar was put somewhere else by hand.
 */
export function delayNote(delay: Micros, short: readonly string[], moved: boolean): string {
  if (moved) return "Some bars are where you put them. Moving this spaces them evenly again.";
  if (short.length > 0) return `${short.join(" and ")} can't leave then: no room in the clip.`;
  return delay > 0 ? "Each one leaves this long after the one before." : "All leave together.";
}
