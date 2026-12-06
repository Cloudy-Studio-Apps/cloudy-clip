import type { AutoPrompt } from "@/modules/project";
import type { AutomaskStatus, AutoTagInfo, MaskJobState } from "../automask.types";

/** How a mask's work state reads in a tag: "Not tracked", "40%", "Changed", "2 to check", "Tracked". */
export function tagOf(job: MaskJobState | undefined): AutoTagInfo {
  if (!job || job.state === "untracked") return { tone: "idle", label: "Not tracked" };
  if (job.state === "tracking" || job.state === "refining") {
    return { tone: "busy", label: `${Math.round(job.progress * 100)}%` };
  }
  if (job.state === "changed") return { tone: "warn", label: "Changed" };
  if (job.state === "failed") return { tone: "warn", label: "Failed" };
  const n = job.problems.length;
  return n > 0 ? { tone: "warn", label: `${n} to check` } : { tone: "ready", label: "Tracked" };
}

/** Whether a clicked frame differs from what the last tracking was made from. */
export function changedSince(prompt: AutoPrompt, last: readonly AutoPrompt[] | undefined): boolean {
  const mine = JSON.stringify(prompt);
  return !last?.some((p) => JSON.stringify(p) === mine);
}

/** Whether two work states hold the same values (fields compared by reference). */
export function sameJob(a: MaskJobState | undefined, b: MaskJobState | undefined): boolean {
  if (!a || !b) return a === b;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)] as (keyof MaskJobState)[]);
  return [...keys].every((k) => a[k] === b[k]);
}

/** Whether what the preview draws changed: some mask's matte or state, not its progress. */
export function drawChanged(next: AutomaskStatus, prev: AutomaskStatus): boolean {
  const keys = new Set([...Object.keys(next.masks), ...Object.keys(prev.masks)]);
  return [...keys].some((k) => {
    const a = next.masks[k];
    const b = prev.masks[k];
    return a?.lastMatte !== b?.lastMatte || a?.state !== b?.state;
  });
}
