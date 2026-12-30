import type { ReactNode } from "react";

interface FieldFrameProps {
  /** Marks its value as one that isn't the default. */
  changed: boolean;
  /** What the row ends with: field actions, a reset. */
  end: ReactNode;
  children: ReactNode;
}

/** A field's row: its control, marked when the value isn't the default, and the row's end. */
export function FieldFrame({ changed, end, children }: FieldFrameProps) {
  return (
    <div data-field-row="" className="group flex min-w-0 items-center gap-1">
      <div
        data-changed={changed ? "" : undefined}
        className="min-w-0 flex-1 data-[changed]:[&_input]:text-mark data-[changed]:[&_label]:border-mark group-data-[key-state=animated]:[&_input]:text-on group-data-[key-state=on-key]:[&_input]:text-mark"
      >
        {children}
      </div>
      {end}
    </div>
  );
}
