import { deepEqual, microsToSeconds, roundTo, type Micros } from "@/core";
import { motionSpans, type Clip, type MotionPart } from "@/modules/project";
import { ownEase } from "../motion.change";
import type { MotionSubject } from "../motion.tab.types";
import type { Block, MotionPresets } from "../motion.types";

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
  const some: MotionSubject["some"] = (test) => having.some((clip) => test(clip.motion![part]!));
  const mixed: MotionSubject["mixed"] = (read) =>
    some((other) => !deepEqual(read(other), read(block)));
  const several = mixed(({ preset }) => preset);
  const preset = several ? undefined : find(block.preset);
  const name = several ? "Mixed" : (preset?.name ?? block.preset);
  return { part, clips, having, lead, block, name, some, mixed, preset };
}

/** Whether the part grows or turns the clip, so that the point it does it from matters. */
export const growsOrTurns = ({ part, block }: MotionSubject): boolean =>
  part !== "loop" && block.channels.some(({ field }) => field === "scale" || field === "rotation");

/** Whether an In or Out has the curve its preset comes with; so does one whose preset isn't there. */
export function hasOwnEase(find: MotionPresets["find"], block: Block, part: MotionPart): boolean {
  const preset = find(block.preset);
  return (
    !preset || part === "loop" || !("ease" in block) || deepEqual(block.ease, ownEase(preset, part))
  );
}

/**
 * How long an In or Out plays on a clip too short for it, when that reads as another time than its own:
 * the least of these clips. Undefined when they all play whole.
 */
export function shortenedTo(clips: readonly Clip[], part: MotionPart): Micros | undefined {
  if (part === "loop") return undefined;
  const lengths = clips.flatMap((clip) => {
    const span = motionSpans(clip)[part];
    const own = clip.motion?.[part]?.duration;
    if (!span || own === undefined) return [];
    const plays = span.to - span.from;
    return shownSeconds(plays) < shownSeconds(own) ? [plays] : [];
  });
  return lengths.length > 0 ? Math.min(...lengths) : undefined;
}

/** A time as the tab writes it, in seconds. */
export const shownSeconds = (time: Micros): number => roundTo(microsToSeconds(time), 2);
