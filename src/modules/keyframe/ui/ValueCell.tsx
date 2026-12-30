import type { ComponentType } from "react";
import type { KeyField, MixKeyField } from "@/modules/animation";
import type { ValueCellProps } from "../keyframe.cell.types";
import { ChoiceCell } from "./ChoiceCell";
import { ColorCell } from "./ColorCell";
import { NumberCell } from "./NumberCell";
import { PaintCell } from "./PaintCell";
import { useCellText } from "./cell.shown.hook";

/** Plain data only says what it is: there is nothing to type. */
function WordsCell(props: ValueCellProps<MixKeyField>) {
  const { text } = useCellText<HTMLSpanElement>(props);
  return <span ref={text} className="truncate px-0.5" />;
}

/** How the value of each kind of field is shown and edited. */
const VALUE_CELLS: {
  [B in KeyField["blend"]]: ComponentType<ValueCellProps<Extract<KeyField, { blend: B }>>>;
} = {
  number: NumberCell,
  color: ColorCell,
  paint: PaintCell,
  step: ChoiceCell,
  mix: WordsCell,
};

/** A field's value, edited in place as its kind asks; empty, but still editable, with none given. */
export function ValueCell(props: ValueCellProps) {
  const Cell = VALUE_CELLS[props.field.blend] as ComponentType<ValueCellProps>;
  return (
    <span className="grid w-full min-w-0 grid-cols-1 items-center text-right font-mono text-xs font-bold text-foreground group-data-[key-state=animated]/cell:text-on group-data-[key-state=on-key]/cell:text-mark">
      <Cell {...props} />
    </span>
  );
}
