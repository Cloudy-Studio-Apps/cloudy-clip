import { secondsToMicros, type Micros } from "@/core";
import type { PropsLive } from "@/modules/inspector";
import type { LoopBlock } from "@/modules/project";
import { shownSeconds } from "../logic/subject";
import { motionConfig } from "../motion.config";
import type { MotionSubject } from "../motion.tab.types";
import type { Block } from "../motion.types";
import { SliderRow } from "./SliderRow";

interface TimeRowProps {
  subject: MotionSubject;
  live: PropsLive;
  label: string;
  /** The value of `motion.set` it changes. */
  name: "duration" | "delay" | "rest";
  range: { min: number; max: number; step: number };
  /** What a block starts with, and what tells `motion.set` to put it back on every clip. */
  initial(block: Block): Micros;
  reset: 0 | null;
  ends?: readonly [string, string];
}

/** A time of the part, in seconds. */
export function TimeRow({ subject, live, label, name, range, initial, reset, ends }: TimeRowProps) {
  const read = (block: Block): Micros => (block as LoopBlock)[name] ?? 0;
  const patch = (seconds: number) => ({ [name]: secondsToMicros(seconds) });
  return (
    <SliderRow
      label={label}
      unit="s"
      {...range}
      most={motionConfig.timing.most}
      ends={ends}
      // The right half of a cut Loop has a wait under 0: it began before the clip.
      value={Math.max(0, shownSeconds(read(subject.block)))}
      changed={subject.some((block) => read(block) !== initial(block))}
      mixed={subject.mixed(read)}
      onInput={(seconds) => live.input(patch(seconds))}
      onCommit={(seconds) => live.commit(patch(seconds))}
      onCancel={live.cancel}
      onReset={() => live.commit({ [name]: reset })}
    />
  );
}
