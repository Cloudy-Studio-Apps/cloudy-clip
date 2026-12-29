import { formatTimecode, parseTimecode, type Micros } from "@/core";
import { TypedField } from "@/ui";

interface TimecodeFieldProps {
  label: string;
  value: Micros;
  disabled?: boolean;
  onCommit(value: Micros): void;
}

/** A length as a timecode to type over. Text that isn't one, or is zero, goes back to the value. */
export function TimecodeField({ label, value, disabled, onCommit }: TimecodeFieldProps) {
  return (
    <TypedField
      label={label}
      value={formatTimecode(value)}
      disabled={disabled}
      onCommit={(text) => {
        const typed = parseTimecode(text);
        if (!typed) return false;
        onCommit(typed);
        return true;
      }}
    />
  );
}
