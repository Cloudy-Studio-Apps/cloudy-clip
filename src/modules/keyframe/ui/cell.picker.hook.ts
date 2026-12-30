import { useRef, useState } from "react";
import { deepEqual } from "@/core";
import type { KeyValue } from "@/modules/project";
import type { ColorChangeInfo, PaintValue } from "@/ui";
import type { CellShown, ValueCellProps } from "../keyframe.cell.types";

/**
 * A cell whose value is picked in a popover: `picked` is what the picker shows (null while it is
 * closed), a drag in it is drawn live, and each pick or finished drag is saved once. One that comes as the
 * picker closes (a press outside a box being typed in) is saved and leaves it closed. `read` gives the
 * picker's value for the cell's.
 */
export function usePickerCell<T extends PaintValue>(
  { value, onStart, onLive, onCommit, onCancel }: ValueCellProps,
  shown: CellShown,
  read: (value: KeyValue | undefined) => T,
) {
  const [picked, setPicked] = useState<T | null>(null);
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (picked !== null) setPicked(() => read(value));
  }
  /** A drag in the picker isn't finished. */
  const dragging = useRef(false);

  const pick = (next: T, { done, dropped }: ColorChangeInfo) => {
    // `Gradient` is an interface, so TypeScript won't see it as plain data.
    const stored = next as unknown as KeyValue;
    dragging.current = !done;
    if (!done) {
      shown.hold(stored);
      onLive?.(stored);
      return;
    }
    setPicked((now) => (now === null ? null : next));
    shown.release();
    // A dropped drag saves nothing, even where keys differ and there is no value to compare with.
    if (dropped || deepEqual(stored, shown.read())) onCancel?.();
    else onCommit(stored);
  };
  const toggle = (open: boolean) => {
    if (open) onStart?.();
    setPicked(open ? () => read(shown.read()) : null);
    if (open || !dragging.current) return;
    // Escape in the middle of a drag drops it.
    dragging.current = false;
    shown.release();
    onCancel?.();
  };
  return { picked, toggle, pick };
}
