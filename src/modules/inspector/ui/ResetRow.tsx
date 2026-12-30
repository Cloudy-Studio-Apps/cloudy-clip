import type { ReactNode } from "react";
import { FieldFrame } from "./FieldFrame";
import { ResetButton } from "./ResetButton";

interface ResetRowProps {
  /** Whether the value isn't the default: marks it and lets it be reset. */
  changed: boolean;
  /** The row is about several things whose values differ: it says so. */
  mixed?: boolean;
  disabled?: boolean;
  onReset(): void;
  children: ReactNode;
}

/** A field's row that ends with its reset and nothing else, for a value that can't be keyed. */
export function ResetRow({
  changed,
  mixed = false,
  disabled = false,
  onReset,
  children,
}: ResetRowProps) {
  return (
    <FieldFrame
      changed={changed}
      end={
        <>
          {mixed && <span className="shrink-0 text-2xs text-muted-foreground">mixed</span>}
          <ResetButton label="Reset" changed={(changed || mixed) && !disabled} onClick={onReset} />
        </>
      }
    >
      {children}
    </FieldFrame>
  );
}
