import { useCallback, useRef } from "react";
import type { ColorKeyField } from "@/modules/animation";
import type { KeyValue } from "@/modules/project";
import { ColorPicker, Popover } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import type { ValueCellProps } from "../keyframe.cell.types";
import { CellButton } from "./CellButton";
import { usePickerCell } from "./cell.picker.hook";
import { useCellShown } from "./cell.shown.hook";

const colorOf = (value: KeyValue | undefined): string =>
  typeof value === "string" ? value : keyframeConfig.cell.mixedColor;

/** A color: its swatch and hex open the picker, and each pick or finished drag in it is saved once. */
export function ColorCell(props: ValueCellProps<ColorKeyField>) {
  const { field, disabled } = props;
  const swatch = useRef<HTMLElement>(null);
  const hex = useRef<HTMLSpanElement>(null);
  const paint = useCallback((next: KeyValue | undefined) => {
    const color = typeof next === "string" ? next : "";
    if (swatch.current) swatch.current.style.background = color;
    if (hex.current) hex.current.textContent = color.slice(1);
  }, []);
  const shown = useCellShown(props, paint);
  const { picked, toggle, pick } = usePickerCell(props, shown, colorOf);

  return (
    <Popover
      open={picked !== null && !disabled}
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
        color={picked ?? keyframeConfig.cell.mixedColor}
        onChange={(next, _opacity, info) => pick(next, info)}
      />
    </Popover>
  );
}
