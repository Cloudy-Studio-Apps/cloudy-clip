import type { ReactNode } from "react";
import { FieldFrame } from "./FieldFrame";
import { ResetButton } from "./ResetButton";

interface ResetRowProps {
  /** Whether the value isn't the default: marks it and lets it be reset. */
  changed: boolean;
  disabled?: boolean;
  onReset(): void;
  children: ReactNode;
}

/** A field's row that ends with its reset and nothing else, for a value that can't be keyed. */
export function ResetRow({ changed, disabled = false, onReset, children }: ResetRowProps) {
  return (
    <FieldFrame
      changed={changed}
      end={<ResetButton label="Reset" changed={changed && !disabled} onClick={onReset} />}
    >
      {children}
    </FieldFrame>
  );
}
