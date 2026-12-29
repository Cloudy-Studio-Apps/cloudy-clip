import { useCallback, useRef, useState } from "react";
import type { ColorKeyField } from "@/modules/animation";
import type { KeyValue } from "@/modules/project";
import { ColorPicker, Popover } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import type { ValueCellProps } from "../keyframe.cell.types";
import { CellButton } from "./CellButton";
import { useCellShown } from "./cell.shown.hook";

const colorOf = (value: KeyValue | undefined): string =>
  typeof value === "string" ? value : keyframeConfig.cell.mixedColor;

/** A color: its swatch and hex open the picker, and each pick or finished drag in it is saved once. */
export function ColorCell(props: ValueCellProps<ColorKeyField>) {
  const { field, value, onStart, onLive, onCommit, onCancel, disabled } = props;
  const swatch = useRef<HTMLElement>(null);
  const hex = useRef<HTMLSpanElement>(null);
  const paint = useCallback((next: KeyValue | undefined) => {
    const color = typeof next === "string" ? next : "";
    if (swatch.current) swatch.current.style.background = color;
    if (hex.current) hex.current.textContent = color.slice(1);
  }, []);
  const shown = useCellShown(props, paint);

  /** The picker's color; null while it is closed. */
  const [color, setColor] = useState<string | null>(null);
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (color !== null) setColor(colorOf(value));
  }
  /** A drag in the picker isn't finished. */
  const dragging = useRef(false);

  const save = (next: string) => {
    dragging.current = false;
    shown.release();
    if (next === shown.read()) onCancel?.();
    else onCommit(next);
  };
  const toggle = (open: boolean) => {
    if (open) onStart?.();
    setColor(open ? colorOf(shown.read()) : null);
    if (open || !dragging.current) return;
    // Escape in the middle of a drag drops it.
    dragging.current = false;
    shown.release();
    onCancel?.();
  };

  return (
    <Popover
      open={color !== null && !disabled}
      onOpenChange={toggle}
      trigger={
        <CellButton
          aria-label={`${field.label} color`}
          disabled={disabled}
          className="flex items-center justify-end gap-1 !text-2xs"
        >
          <i ref={swatch} className="size-2.5 shrink-0 rounded-xs border border-border" />
          <span ref={hex} />
        </CellButton>
      }
    >
      <ColorPicker
        color={color ?? keyframeConfig.cell.mixedColor}
        onChange={(next, _opacity, { done }) => {
          if (done) {
            setColor(next);
            return save(next);
          }
          dragging.current = true;
          shown.hold(next);
          onLive?.(next);
        }}
      />
    </Popover>
  );
}
