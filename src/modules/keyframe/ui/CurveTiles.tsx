import { keyframeConfig } from "../keyframe.config";
import { useCurves } from "./curves.hook";
import { EaseThumb } from "./EaseThumb";
import { usePickedCurve } from "./picked.curve.hook";
import { PictureButton } from "./PictureButton";
import { useKeyActions } from "./key.actions.hook";

/**
 * Every curve as a picture, the one the picked segments share on: a press gives it to them. All off with
 * no segment picked.
 */
export function CurveButtons({ look }: { look?: "tile" | "strip" }) {
  const actions = useKeyActions();
  const { segments, preset } = usePickedCurve();
  return useCurves().map(({ id, label, ease, hint }) => (
    <PictureButton
      key={id}
      look={look}
      label={label}
      title={hint ?? label}
      on={preset === id}
      disabled={segments.length === 0}
      onPress={() => actions.ease(id)}
    >
      <EaseThumb ease={ease} />
    </PictureButton>
  ));
}

/** The curves to pick from in a menu or a popover, in rows. It follows the selection while it is open. */
export function CurveTiles() {
  return (
    <div
      className="grid gap-1 p-1"
      style={{ gridTemplateColumns: `repeat(${keyframeConfig.tiles.curveColumns}, 1fr)` }}
    >
      <CurveButtons />
    </div>
  );
}
