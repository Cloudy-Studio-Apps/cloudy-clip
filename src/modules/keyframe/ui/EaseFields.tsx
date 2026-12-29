import { roundTo } from "@/core";
import { EASE_KINDS, projectConfig, type KeyEase } from "@/modules/project";
import { NumberField } from "@/ui";
import { keyframeConfig } from "../keyframe.config";

interface EaseFieldsProps {
  ease: KeyEase;
  /** A number changed: the same curve with it. */
  onChange(ease: KeyEase): void;
}

/** A box for each number of a curve, in the ranges its kind gives (`EASE_KINDS`); nothing for a kind without any. */
export function EaseFields({ ease, onChange }: EaseFieldsProps) {
  const params = Object.entries(EASE_KINDS[ease.kind].params);
  if (params.length === 0) return null;
  const numbers = ease as unknown as Readonly<Record<string, number>>;
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1.5">
      {params.map(([name, { label, min, max, step }]) => (
        <div key={name} className="min-w-0 text-2xs text-subtle-foreground">
          <span aria-hidden>{label}</span>
          <NumberField
            label={label}
            value={roundTo(numbers[name]!, keyframeConfig.editor.decimals)}
            min={min}
            max={max}
            step={step}
            onChange={(typed) => {
              // A count takes only whole numbers.
              const decimals = Number.isInteger(step) ? 0 : projectConfig.ease.decimals;
              onChange({ ...ease, [name]: roundTo(typed, decimals) } as KeyEase);
            }}
          />
        </div>
      ))}
    </div>
  );
}
