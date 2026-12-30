import { useStore } from "zustand";
import { useModule } from "@/core";
import { PaintField, type PaintValue } from "@/ui";
import type { FieldControlProps } from "../../inspector.types";
import { inspectorConfig } from "../../inspector.config";
import { inspectorRef } from "../../inspector.ref";
import { withOpacity } from "../../logic/paths";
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
  const paint = (value ?? "#000000") as PaintValue;
  const { opacity, patch } = withOpacity(path, spec, values);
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
          if (info.dropped) return live.cancel();
          if (!info.done) return live.input(patch(next, alpha));
          live.commit(patch(next, alpha));
          if (typeof next === "string") return recents.push(next);
          // A switch to a gradient picked no color.
          if (typeof paint === "string") return;
          const changed = next.stops.find((s, i) => s.color !== paint.stops[i]?.color);
          if (changed) recents.push(changed.color);
        }}
      />
    </FieldRow>
  );
}
