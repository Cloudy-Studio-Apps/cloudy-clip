import { useModule } from "@/core";
import { FieldRow, ResetRow } from "@/modules/inspector";
import { SegmentedControl, SelectField } from "@/ui";
import { kineticRef } from "../kinetic.ref";
import type { AnimationRowProps, ChoiceRowSpec } from "../kinetic.types";
import { statusOf } from "../logic/status";

/** A row that picks one of a few values. */
export function ChoiceRow({ row, shared, own, edit }: AnimationRowProps<ChoiceRowSpec>) {
  const { animation } = shared;
  const preset = useModule(kineticRef).find(animation.preset);
  const { mixed, changed } = statusOf(row.read, shared, own);
  const [base] = own;
  const label = row.label(animation.when);
  const Control = row.control === "select" ? SelectField : SegmentedControl;
  return (
    <ResetRow
      changed={!row.fixed && changed}
      mixed={mixed}
      onReset={() => base && edit.set(row.write(row.read(base)))}
    >
      <FieldRow label={label}>
        <Control
          label={label}
          options={row.options(animation, preset)}
          value={row.read(animation)}
          onChange={(value) => edit.set(row.write(value))}
        />
      </FieldRow>
    </ResetRow>
  );
}
