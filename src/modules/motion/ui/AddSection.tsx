import { FieldRow, ResetRow } from "@/modules/inspector";
import { fromDisplay, toDisplay } from "@/modules/element";
import type { EdgeBlock, MotionAdd } from "@/modules/project";
import { SliderField, Switch } from "@/ui";
import { motionConfig } from "../motion.config";
import type { MotionSectionProps } from "../motion.tab.types";
import type { Block } from "../motion.types";

const { size, turn, blur } = motionConfig.add;

/** A thing in the part's `add`. */
const inAdd = (name: keyof MotionAdd) => ({
  id: name,
  read: (block: Block) => (block as EdgeBlock).add?.[name],
  change: (value: number | true | null) => ({ add: { [name]: value } }),
});

/** What can be mixed in: where it is kept, the value switching it on gives, and its slider when it has one. */
const ADDS: readonly {
  id: string;
  label: string;
  read(block: Block): number | true | undefined;
  change(value: number | true | null): Record<string, unknown>;
  first: number | true;
  slider?: { min: number; max: number; step: number };
  display?: { scale: number; unit: string };
}[] = [
  { ...inAdd("fade"), label: "Fade", first: true },
  {
    ...inAdd("size"),
    label: "Size",
    first: size.first,
    slider: size,
    display: { scale: 100, unit: "%" },
  },
  {
    ...inAdd("turn"),
    label: "Turn",
    first: turn.first,
    slider: turn,
    display: { scale: 1, unit: "°" },
  },
  {
    id: "blur",
    label: "Blur",
    read: (block) => (block as EdgeBlock).blur,
    change: (value) => ({ blur: value }),
    first: blur.first,
    slider: blur,
    display: { scale: 100, unit: "%" },
  },
];

/** What is mixed into the movement: a switch each, with a slider while it is on. */
export function AddSection({ subject, edit, onAdd }: MotionSectionProps) {
  const { live } = edit;
  return ADDS.map(({ id, label, read, change, first, slider, display }) => {
    const value = read(subject.block);
    const on = value !== undefined;
    const shown = (stored: number) => Math.round(toDisplay(stored, display));
    const patch = (next: number) => change(fromDisplay(next, display));
    return (
      <ResetRow
        key={id}
        changed={on}
        mixed={subject.mixed(read)}
        onReset={() => live.commit(change(null))}
      >
        <FieldRow label={label}>
          <div className="flex h-7 min-w-0 flex-1 items-center gap-2.5">
            <Switch
              label={label}
              checked={on}
              onChange={(checked) =>
                checked ? onAdd(change(first), label) : live.commit(change(null))
              }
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
