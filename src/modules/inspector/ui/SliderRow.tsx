import type { ComponentProps } from "react";
import { SliderField } from "@/ui";
import { FieldRow } from "./controls/FieldRow";
import { ResetRow } from "./ResetRow";

interface SliderRowProps extends Pick<
  ComponentProps<typeof SliderField>,
  "min" | "max" | "step" | "most" | "unit" | "ends"
> {
  label: string;
  /** As it is shown. */
  value: number;
  /** It isn't what the reset takes it back to. */
  changed: boolean;
  mixed: boolean;
  /** False when there is nothing to take it back to. */
  resettable?: boolean;
  onInput(value: number): void;
  onCommit(value: number): void;
  onCancel(): void;
  onReset(): void;
}

/** A number of its own: its name, a slider with its box, and its reset. */
export function SliderRow({
  label,
  value,
  changed,
  mixed,
  resettable = true,
  onReset,
  ...slider
}: SliderRowProps) {
  return (
    <ResetRow changed={changed} mixed={mixed} disabled={!resettable} onReset={onReset}>
      <FieldRow label={label}>
        <SliderField bare label={label} value={value} {...slider} />
      </FieldRow>
    </ResetRow>
  );
}
