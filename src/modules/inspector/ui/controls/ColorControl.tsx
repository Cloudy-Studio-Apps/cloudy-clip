import { useStore } from "zustand";
import { useModule } from "@/core";
import { ColorField } from "@/ui";
import type { FieldControlProps } from "../../inspector.types";
import { inspectorConfig } from "../../inspector.config";
import { inspectorRef } from "../../inspector.ref";
import { withOpacity } from "../../logic/paths";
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
  const { opacity, patch } = withOpacity(path, spec, values);
  return (
    <FieldRow label={label}>
      <ColorField
        bare
        label={label}
        color={typeof value === "string" ? value : "#000000"}
        opacity={opacity}
        disabled={disabled}
        swatches={inspectorConfig.swatches}
        recents={colors}
        onChange={(color, alpha, info) => {
          if (info.dropped) return live.cancel();
          if (!info.done) return live.input(patch(color, alpha));
          live.commit(patch(color, alpha));
          recents.push(color);
        }}
      />
    </FieldRow>
  );
}
