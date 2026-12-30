import { useStore } from "zustand";
import { useModule } from "@/core";
import { GradientField, type GradientValue } from "@/ui";
import type { FieldControlProps } from "../../inspector.types";
import { inspectorConfig } from "../../inspector.config";
import { inspectorRef } from "../../inspector.ref";
import { pathPatch } from "../../logic/paths";
import { FieldRow } from "./FieldRow";

/**
 * A gradient: drags show live; a release commits once, and a changed stop's color is remembered in
 * the recent colors.
 */
export function GradientControl({ path, value, label, live, disabled }: FieldControlProps) {
  const recents = useModule(inspectorRef).recents;
  const colors = useStore(recents.store, (s) => s.colors);
  const gradient = value as GradientValue;
  return (
    <FieldRow label={label}>
      <GradientField
        label={label}
        value={gradient}
        disabled={disabled}
        swatches={inspectorConfig.swatches}
        recents={colors}
        onChange={(next, info) => {
          if (info.dropped) return live.cancel();
          const patch = pathPatch(path, next);
          if (!info.done) return live.input(patch);
          live.commit(patch);
          const changed = next.stops.find((s, i) => s.color !== gradient.stops[i]?.color);
          if (changed) recents.push(changed.color);
        }}
      />
    </FieldRow>
  );
}
