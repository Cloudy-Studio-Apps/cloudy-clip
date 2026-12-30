import { useStore } from "zustand";
import { useModule } from "@/core";
import { ColorField } from "@/ui";
import type { FieldControlProps } from "../../inspector.types";
import { inspectorConfig } from "../../inspector.config";
import { inspectorRef } from "../../inspector.ref";
import { withOpacity } from "../../logic/paths";
import { pickedColor } from "../../logic/recents";
import { FieldRow } from "./FieldRow";

/**
 * A color (and its sibling opacity, when the spec names one): drags show live; a release, typed
 * hex or swatch commits once and is remembered in the recent colors.
 */
export function ColorControl({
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
  const shown = typeof value === "string" ? value : inspectorConfig.fallbackColor;
  const { opacity, change } = withOpacity(path, spec, values, live);
  return (
    <FieldRow label={label}>
      <ColorField
        bare
        label={label}
        color={shown}
        opacity={opacity}
        disabled={disabled}
        swatches={inspectorConfig.swatches}
        recents={colors}
        onChange={(color, alpha, info) => {
          change(color, alpha, info);
          const picked = info.done && pickedColor(shown, color);
          if (picked) recents.push(picked);
        }}
      />
    </FieldRow>
  );
}
