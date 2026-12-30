import type { ComponentProps, ReactNode } from "react";
import { FieldRow, ResetRow } from "@/modules/inspector";
import { SliderField } from "@/ui";

interface SliderRowProps extends Pick<
  ComponentProps<typeof SliderField>,
  "min" | "max" | "step" | "most" | "unit" | "ends"
> {
  label: string;
  /** As it is shown. */
  value: number;
  /** As it is shown: marks another value, which the reset takes back to it. */
  initial: number;
  mixed: boolean;
  onInput(value: number): void;
  onCommit(value: number): void;
  onCancel(): void;
  onReset(): void;
  /** Before the slider, such as a switch. */
  leading?: ReactNode;
}

/** A number of the part: its name, a slider with its box, and its reset. */
export function SliderRow({
  label,
  value,
  initial,
  mixed,
  onReset,
  leading,
  ...slider
}: SliderRowProps) {
  return (
    <ResetRow changed={value !== initial} mixed={mixed} onReset={onReset}>
      <FieldRow label={label}>
        {leading}
        <SliderField bare label={label} value={value} {...slider} />
      </FieldRow>
    </ResetRow>
  );
}
