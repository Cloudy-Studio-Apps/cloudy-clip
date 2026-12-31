import { FieldRow, ResetRow } from "@/modules/inspector";
import { CurvePicker } from "@/modules/keyframe";
import { motionConfig } from "@/modules/motion";
import type { AnimationRowProps, CurveRowSpec } from "../kinetic.types";
import { statusOf } from "../logic/status";

/** The curve of each piece. */
export function FeelRow({ row, shared, own, edit }: AnimationRowProps<CurveRowSpec>) {
  const { animation } = shared;
  const [base] = own;
  const { mixed, changed } = statusOf(row.read, shared, own);
  return (
    <ResetRow
      changed={changed}
      mixed={mixed}
      disabled={!base}
      onReset={() => row.reset && edit.set(row.reset)}
    >
      <FieldRow label={row.label(animation.when)}>
        <CurvePicker
          current={row.read(animation)}
          first={motionConfig.curves}
          onPick={(curve) => curve.ease && edit.set(row.write(curve.ease))}
        />
      </FieldRow>
    </ResetRow>
  );
}
