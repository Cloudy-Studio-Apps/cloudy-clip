import { deepEqual } from "@/core";
import { FieldRow, ResetRow } from "@/modules/inspector";
import { CurvePicker } from "@/modules/keyframe";
import { presetEase, projectConfig, type EdgeBlock, type LoopBlock } from "@/modules/project";
import { SegmentedControl } from "@/ui";
import { motionConfig } from "../motion.config";
import type { Block, MotionSectionProps } from "../motion.types";
import { TimeRow } from "./TimeRow";

const { timing, parts, curves } = motionConfig;
const ALWAYS = "always";

/** The curve of an In or Out. */
function FeelRow({ subject, edit }: MotionSectionProps) {
  const read = (block: Block) => (block as EdgeBlock).ease;
  const ease = read(subject.block);
  const initial =
    subject.preset?.ease?.[subject.part as "in" | "out"] ?? presetEase(projectConfig.ease.first)!;
  return (
    <ResetRow
      changed={!deepEqual(ease, initial)}
      mixed={subject.mixed(read)}
      onReset={() => edit.live.commit({ ease: initial })}
    >
      <FieldRow label="Feel">
        <CurvePicker
          current={ease}
          first={curves}
          onPick={(curve) => edit.live.commit({ ease: curve.ease })}
        />
      </FieldRow>
    </ResetRow>
  );
}

/** How many turns of a Loop. */
function TimesRow({ subject, edit }: MotionSectionProps) {
  const read = (block: Block) => (block as LoopBlock).times;
  const times = read(subject.block);
  const counts = [...new Set([...timing.times, ...(times === undefined ? [] : [times])])];
  return (
    <ResetRow
      changed={times !== undefined}
      mixed={subject.mixed(read)}
      onReset={() => edit.live.commit({ times: null })}
    >
      <FieldRow label="Times">
        <SegmentedControl
          label="How many times"
          options={[
            { value: ALWAYS, label: "Always" },
            ...counts.sort((a, b) => a - b).map((n) => ({ value: String(n), label: String(n) })),
          ]}
          value={String(times ?? ALWAYS)}
          onChange={(id) => edit.live.commit({ times: id === ALWAYS ? null : Number(id) })}
        />
      </FieldRow>
    </ResetRow>
  );
}

/** How fast it is and when it starts; the curve of an In or Out, the turns of a Loop. */
export function TimingSection({ subject, edit }: MotionSectionProps) {
  const { part, preset, block, having } = subject;
  const { live } = edit;
  const loop = part === "loop";
  return (
    <>
      <TimeRow
        subject={subject}
        live={live}
        name="duration"
        label={loop ? "One turn" : "Speed"}
        ends={["Fast", "Slow"]}
        range={loop ? timing.turn : timing.edge}
        initial={preset?.duration ?? block.duration}
      />
      {/* With several, One after another says how each waits. */}
      {having.length === 1 && (
        <TimeRow
          subject={subject}
          live={live}
          name="delay"
          label={parts[part].wait}
          range={timing.delay}
          initial={0}
        />
      )}
      {loop ? (
        <>
          <TimeRow
            subject={subject}
            live={live}
            name="rest"
            label="Rest"
            range={timing.rest}
            initial={0}
          />
          <TimesRow subject={subject} edit={edit} />
        </>
      ) : (
        <FeelRow subject={subject} edit={edit} />
      )}
    </>
  );
}
