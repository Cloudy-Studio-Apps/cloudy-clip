import { deepEqual } from "@/core";
import type { Clip, MotionPart } from "@/modules/project";
import type { MotionPresets, MotionSubject } from "../motion.types";

/** A part of some clips as the tab's sections see it; undefined while none of them has it. */
export function subjectOf(
  { find }: MotionPresets,
  clips: readonly Clip[],
  part: MotionPart,
): MotionSubject | undefined {
  const having = clips.filter((clip) => clip.motion?.[part]);
  const [lead] = having;
  const block = lead?.motion?.[part];
  if (!lead || !block) return undefined;
  const mixed: MotionSubject["mixed"] = (read) =>
    having.some((clip) => !deepEqual(read(clip.motion![part]!), read(block)));
  const several = mixed(({ preset }) => preset);
  const preset = several ? undefined : find(block.preset);
  const name = several ? "Mixed" : (preset?.name ?? block.preset);
  return { part, clips, having, lead, block, name, mixed, preset };
}

/** Whether the part grows or turns the clip, so that the point it does it from matters. */
export const growsOrTurns = ({ part, block }: MotionSubject): boolean =>
  part !== "loop" && block.channels.some(({ field }) => field === "scale" || field === "rotation");
