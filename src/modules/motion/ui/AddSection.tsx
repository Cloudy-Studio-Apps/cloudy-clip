import { FieldRow, ResetRow } from "@/modules/inspector";
import { fromDisplay, toDisplay } from "@/modules/element";
import type { EdgeBlock, MotionAdd } from "@/modules/project";
import { SliderField, Switch } from "@/ui";
import { motionConfig } from "../motion.config";
import type { MotionSectionProps } from "../motion.tab.types";
import type { Block } from "../motion.types";

/** What can be mixed in: the value switching it on gives, and its slider when it has one. */
const ADDS: readonly {
  name: keyof MotionAdd;
  label: string;
  first: number | true;
  slider?: { min: number; max: number; step: number };
  display?: { scale: number; unit: string };
}[] = [
  { name: "fade", label: "Fade", first: true },
  {
    name: "size",
    label: "Size",
    first: motionConfig.add.size.first,
    slider: motionConfig.add.size,
    display: { scale: 100, unit: "%" },
  },
  {
    name: "turn",
    label: "Turn",
    first: motionConfig.add.turn.first,
    slider: motionConfig.add.turn,
    display: { scale: 1, unit: "°" },
  },
];

/** What is mixed into the movement: a switch each, with a slider while it is on. */
export function AddSection({ subject, edit }: MotionSectionProps) {
  const { live } = edit;
  return ADDS.map(({ name, label, first, slider, display }) => {
    const read = (block: Block) => (block as EdgeBlock).add?.[name];
    const value = read(subject.block);
    const on = value !== undefined;
    const shown = (stored: number) => Math.round(toDisplay(stored, display));
    const patch = (next: number) => ({ add: { [name]: fromDisplay(next, display) } });
    return (
      <ResetRow
        key={name}
        changed={on}
        mixed={subject.mixed(read)}
        onReset={() => live.commit({ add: { [name]: null } })}
      >
        <FieldRow label={label}>
          <div className="flex h-7 min-w-0 flex-1 items-center gap-2.5">
            <Switch
              label={label}
              checked={on}
              onChange={(checked) => live.commit({ add: { [name]: checked ? first : null } })}
            />
            {slider && typeof value === "number" && (
              <SliderField
                bare
                label={label}
                value={shown(value)}
                min={shown(slider.min)}
                max={shown(slider.max)}
                step={shown(slider.step)}
                unit={display?.unit}
                onInput={(next) => live.input(patch(next))}
                onCommit={(next) => live.commit(patch(next))}
                onCancel={live.cancel}
              />
            )}
          </div>
        </FieldRow>
      </ResetRow>
    );
  });
}
