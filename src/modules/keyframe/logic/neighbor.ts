import type { Micros } from "@/core";
import type { KeyOwner } from "@/modules/animation";
import type { KeyJump, PanelOwner } from "../keyframe.types";

/** The closest of `times` before or after `from`; undefined with none that way. */
export function neighborTime(
  times: readonly Micros[],
  from: Micros,
  dir: KeyJump,
): Micros | undefined {
  let best: Micros | undefined;
  for (const time of times) {
    const beyond = dir === "prev" ? time < from : time > from;
    if (beyond && (best === undefined || Math.abs(time - from) < Math.abs(best - from))) {
      best = time;
    }
  }
  return best;
}

/** The timeline times of an owner's keys on these paths, without those before 0, where no playhead goes. */
export function keyTimes(owner: KeyOwner, paths: readonly string[]): Micros[] {
  return paths
    .flatMap((path) => (owner.animation[path]?.keys ?? []).map((key) => owner.toTimeline(key.t)))
    .filter((time) => time >= 0);
}

/** `keyTimes` of every row listed. */
export function listedTimes(rows: readonly PanelOwner[]): Micros[] {
  return rows.flatMap(({ owner, fields }) =>
    keyTimes(
      owner,
      fields.map(({ path }) => path),
    ),
  );
}
