import { useModule, usePoint } from "@/core";
import { textAnimationPresets } from "../kinetic.points";
import { kineticRef } from "../kinetic.ref";
import type { AnimationEditor, SharedAnimation } from "../kinetic.types";
import { ownValues, rowsOf } from "../logic/rows";
import { ChoiceRow } from "./ChoiceRow";
import { FeelRow } from "./FeelRow";
import { NumberRow } from "./NumberRow";

interface AnimationRowsProps {
  shared: SharedAnimation;
  edit: AnimationEditor;
}

/** The settings of one animation, a row for each entry of `ANIMATION_ROWS` it shows. */
export function AnimationRows({ shared, edit }: AnimationRowsProps) {
  // `find` reads the point: resets and moments follow a preset that comes or goes.
  usePoint(textAnimationPresets);
  const preset = useModule(kineticRef).find(shared.animation.preset);
  const own = shared.entries.map(({ clip, animation }) => ownValues(preset, animation, clip));
  const about = { shared, own, edit };
  return (
    <div className="flex flex-col gap-1.5 pb-2 pl-5">
      {rowsOf(shared.animation).map((row) => {
        // A drag belongs to what it began on: another preset or moment draws a new slider.
        if (row.control === "slider") {
          return <NumberRow key={`${row.id}:${edit.key}`} row={row} {...about} />;
        }
        if (row.control === "curve") return <FeelRow key={row.id} row={row} {...about} />;
        return <ChoiceRow key={row.id} row={row} {...about} />;
      })}
    </div>
  );
}
