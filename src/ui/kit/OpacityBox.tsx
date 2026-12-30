import { NumberField } from "./NumberField";
import type { ColorChangeInfo } from "./kit.types";

interface OpacityBoxProps {
  /** Accessible name of what it fades. */
  label: string;
  /** 0–1; shown as a %. */
  opacity: number;
  onChange(opacity: number, info: ColorChangeInfo): void;
  /** Drawn first; dragging it changes the number live. */
  prefix?: string;
  className?: string;
  /** Shown dimmed; nothing can be changed. */
  disabled?: boolean;
}

/** An opacity as a % box. */
export function OpacityBox({ label, opacity, onChange, ...box }: OpacityBoxProps) {
  return (
    <NumberField
      {...box}
      label={`${label} opacity`}
      value={Math.round(opacity * 100)}
      min={0}
      max={100}
      unit="%"
      onInput={(percent) => onChange(percent / 100, { done: false })}
      onChange={(percent) => onChange(percent / 100, { done: true })}
    />
  );
}
