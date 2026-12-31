import { useModule } from "@/core";
import { FieldRow, ResetRow } from "@/modules/inspector";
import { SegmentedControl, SelectField } from "@/ui";
import { kineticConfig } from "../kinetic.config";
import { kineticRef } from "../kinetic.ref";
import type { AnimationRowProps, ChoiceRowSpec } from "../kinetic.types";
import { statusOf } from "../logic/status";

const { panel } = kineticConfig;

/** A row that picks one of a few values. */
export function ChoiceRow({ row, shared, own, edit }: AnimationRowProps<ChoiceRowSpec>) {
  const { animation } = shared;
  const preset = useModule(kineticRef).find(animation.preset);
  const { mixed, changed } = statusOf(row.read, shared, own);
  const [base] = own;
  const label = row.label(animation.when);
  const value = row.read(animation);
  const options = row.options(animation, preset);
  // Where the clips differ none is picked, so any of them can be, for all.
  const control =
    row.control === "select" ? (
      <SelectField
        label={label}
        options={mixed ? [{ value: "", label: panel.mixed }, ...options] : options}
        value={mixed ? "" : value}
        onChange={(next) => next !== "" && edit.set(row.write(next))}
      />
    ) : (
      <SegmentedControl
        label={label}
        options={options}
        value={mixed ? undefined : value}
        onChange={(next) => edit.set(row.write(next))}
      />
    );
  return (
    <ResetRow
      changed={!row.fixed && changed}
      mixed={mixed}
      disabled={row.fixed || !base}
      onReset={() => base && edit.set(row.write(row.read(base)))}
    >
      <FieldRow label={label}>{control}</FieldRow>
    </ResetRow>
  );
}
