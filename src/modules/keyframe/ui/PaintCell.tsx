import { useCallback, useRef } from "react";
import type { PaintKeyField } from "@/modules/animation";
import { paintCss } from "@/modules/element";
import type { KeyValue } from "@/modules/project";
import { PaintField, Popover, type PaintValue } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import type { ValueCellProps } from "../keyframe.cell.types";
import { CellButton } from "./CellButton";
import { usePickerCell } from "./cell.picker.hook";
import { useCellShown } from "./cell.shown.hook";

/** A paint key's value is a color or a whole gradient. */
const asPaint = (value: KeyValue | undefined) => value as unknown as PaintValue | undefined;

const pickedOf = (value: KeyValue | undefined): PaintValue =>
  asPaint(value) ?? keyframeConfig.cell.mixedColor;

/** A color or a gradient: its swatch and hex (or "Gradient") open the editor of both. */
export function PaintCell(props: ValueCellProps<PaintKeyField>) {
  const { field, disabled } = props;
  const swatch = useRef<HTMLElement>(null);
  const words = useRef<HTMLSpanElement>(null);
  const paint = useCallback((next: KeyValue | undefined) => {
    const value = asPaint(next);
    if (swatch.current) swatch.current.style.background = value ? paintCss(value) : "";
    if (words.current) {
      words.current.textContent = typeof value === "object" ? "Gradient" : (value?.slice(1) ?? "");
    }
  }, []);
  const shown = useCellShown(props, paint);
  const { picked, toggle, pick } = usePickerCell(props, shown, pickedOf);

  return (
    <Popover
      open={picked !== null && !disabled}
      onOpenChange={toggle}
      trigger={
        <CellButton
          aria-label={`${field.label} fill`}
          disabled={disabled}
          className="flex items-center justify-end gap-1 !text-2xs"
        >
          <i ref={swatch} className="size-2.5 shrink-0 rounded-xs border border-border" />
          <span ref={words} />
        </CellButton>
      }
    >
      <div className="flex w-60">
        <PaintField
          label={field.label}
          value={picked ?? keyframeConfig.cell.mixedColor}
          onChange={(next, _opacity, info) => pick(next, info)}
        />
      </div>
    </Popover>
  );
}
