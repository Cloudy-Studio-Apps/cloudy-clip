import { useState } from "react";
import { useModule } from "@/core";
import { Button } from "@/ui";
import type { CurvePickerProps } from "../keyframe.types";
import { keyframeRef } from "../keyframe.ref";
import { CurveButtons } from "./CurveButtons";
import { useCurves } from "./curves.hook";

/**
 * Every curve a key can take as pictures (built-in, addons' and saved), for a value that holds a
 * curve: `current` is marked, a press gives `onPick` the curve. Only the `first` ones show until the
 * rest are asked for. No keys or selection in it.
 */
export function CurvePicker({ current, onPick, first }: CurvePickerProps) {
  const { curves } = useModule(keyframeRef);
  const list = useCurves();
  const [all, setAll] = useState(false);
  return (
    <div className="flex flex-wrap gap-1">
      <CurveButtons
        curves={all ? list : list.slice(0, first)}
        on={(current && curves.nameOf(current)?.id) ?? null}
        onPick={onPick}
      />
      {list.length > first && (
        <Button variant="secondary" size="sm" onClick={() => setAll(!all)}>
          {all ? "Fewer" : "All curves"}
        </Button>
      )}
    </div>
  );
}
