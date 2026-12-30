import { useStore } from "zustand";
import { useModule } from "@/core";
import { PaintField, type PaintValue } from "@/ui";
import type { FieldControlProps } from "../../inspector.types";
import { inspectorConfig } from "../../inspector.config";
import { inspectorRef } from "../../inspector.ref";
import { withOpacity } from "../../logic/paths";
import { pickedColor } from "../../logic/recents";
import { FieldRow } from "./FieldRow";

/**
 * A color or a gradient (with the sibling opacity, when the spec names one): drags show live; a
 * release, typed hex, swatch or switch commits once, and a picked color is remembered in the recent
 * colors.
 */
export function PaintControl({
  path,
  spec,
  value,
  values,
  label,
  live,
  disabled,
}: FieldControlProps) {
  const recents = useModule(inspectorRef).recents;
  const colors = useStore(recents.store, (s) => s.colors);
  const paint = (value ?? inspectorConfig.fallbackColor) as PaintValue;
  const { opacity, change } = withOpacity(path, spec, values, live);
  return (
    <FieldRow label={label}>
      <PaintField
        label={label}
        value={paint}
        opacity={opacity}
        disabled={disabled}
        swatches={inspectorConfig.swatches}
        recents={colors}
        onChange={(next, alpha, info) => {
          change(next, alpha, info);
          const picked = info.done && pickedColor(paint, next);
          if (picked) recents.push(picked);
        }}
      />
    </FieldRow>
  );
}
