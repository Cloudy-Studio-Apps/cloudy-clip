import { SliderRow } from "@/modules/inspector";
import type { AnimationRowProps, SliderRowSpec } from "../kinetic.types";
import { statusOf } from "../logic/status";

/** A row with a slider: it draws live, and writes on release. */
export function NumberRow({ row, shared, own, edit }: AnimationRowProps<SliderRowSpec>) {
  const { animation } = shared;
  const [base] = own;
  return (
    <SliderRow
      {...row.range}
      label={row.label(animation.when)}
      resettable={base !== undefined}
      {...statusOf(row.read, shared, own)}
      value={row.read(animation)}
      onInput={(shown) => edit.input(row.write(shown))}
      onCommit={(shown) => edit.commit(row.write(shown))}
      onCancel={edit.cancel}
      onReset={() => base && edit.set(row.reset ?? row.write(row.read(base)))}
    />
  );
}
