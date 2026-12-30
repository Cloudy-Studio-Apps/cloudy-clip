import type { ReactNode } from "react";
import { keyframeConfig } from "../keyframe.config";
import { CurveButtons } from "./CurveButtons";
import { useCurves } from "./curves.hook";
import { useKeyActions } from "./key.actions.hook";
import { usePickedCurve } from "./picked.curve.hook";

/**
 * Every curve, the one the picked segments share on: a press gives it to them. All off with no
 * segment picked. `children` go before the saved ones.
 */
export function PickedCurveButtons({
  look,
  children,
}: {
  look?: "tile" | "strip";
  children?: ReactNode;
}) {
  const curves = useCurves();
  const actions = useKeyActions();
  // Read once for all the pictures: it looks through the picked keys at every change of the project.
  const { segments, preset } = usePickedCurve();
  return (
    <CurveButtons
      curves={curves}
      on={preset}
      disabled={segments.length === 0}
      onPick={(curve) => actions.ease(curve.id)}
      look={look}
    >
      {children}
    </CurveButtons>
  );
}

/** The curves to pick from in a menu or a popover, in rows. It follows the selection while it is open. */
export function CurveTiles() {
  return (
    <div
      className="grid gap-1 p-1"
      style={{ gridTemplateColumns: `repeat(${keyframeConfig.tiles.curveColumns}, 1fr)` }}
    >
      <PickedCurveButtons />
    </div>
  );
}
