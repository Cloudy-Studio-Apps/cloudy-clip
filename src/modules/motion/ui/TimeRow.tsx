import { microsToSeconds, roundTo, secondsToMicros, type Micros } from "@/core";
import type { PropsLive } from "@/modules/inspector";
import type { LoopBlock } from "@/modules/project";
import { motionConfig } from "../motion.config";
import type { Block, MotionSubject } from "../motion.types";
import { SliderRow } from "./SliderRow";

interface TimeRowProps {
  subject: MotionSubject;
  live: PropsLive;
  label: string;
  /** The value of `motion.set` it changes. */
  name: "duration" | "delay" | "rest";
  range: { min: number; max: number; step: number };
  initial: Micros;
  ends?: readonly [string, string];
}

/** A time of the part, in seconds. */
export function TimeRow({ subject, live, label, name, range, initial, ends }: TimeRowProps) {
  const read = (block: Block): Micros => (block as LoopBlock)[name] ?? 0;
  const shown = (time: Micros) => roundTo(microsToSeconds(time), 2);
  const patch = (seconds: number) => ({ [name]: secondsToMicros(seconds) });
  return (
    <SliderRow
      label={label}
      unit="s"
      {...range}
      most={motionConfig.timing.most}
      ends={ends}
      // The right half of a cut Loop has a wait under 0: it began before the clip.
      value={Math.max(0, shown(read(subject.block)))}
      initial={shown(initial)}
      mixed={subject.mixed(read)}
      onInput={(seconds) => live.input(patch(seconds))}
      onCommit={(seconds) => live.commit(patch(seconds))}
      onCancel={live.cancel}
      onReset={() => live.commit({ [name]: initial })}
    />
  );
}
