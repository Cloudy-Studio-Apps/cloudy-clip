import { Check } from "lucide-react";
import { useState } from "react";
import type { StepKeyField } from "@/modules/animation";
import type { KeyValue } from "@/modules/project";
import { MenuList, Popover } from "@/ui";
import type { ValueCellProps } from "../keyframe.cell.types";
import { formatValue } from "../logic/format";
import { CellButton } from "./CellButton";
import { useCellText } from "./cell.shown.hook";

/** One of a field's values, from a menu; a field without them is true or false, and a press turns it. */
export function ChoiceCell(props: ValueCellProps<StepKeyField>) {
  const { field, onStart, onCommit, disabled } = props;
  const { text, shown } = useCellText<HTMLButtonElement>(props);
  /** The value the menu opened on; null while it is closed. */
  const [menu, setMenu] = useState<{ current: KeyValue | undefined } | null>(null);

  if (!field.values) {
    return (
      <CellButton
        ref={text}
        title={field.label}
        disabled={disabled}
        onClick={() => {
          onStart?.();
          onCommit(shown.read() !== true);
        }}
      />
    );
  }
  return (
    <Popover
      open={menu !== null && !disabled}
      onOpenChange={(open) => {
        if (open) onStart?.();
        setMenu(open ? { current: shown.read() } : null);
      }}
      trigger={<CellButton ref={text} title={field.label} disabled={disabled} />}
    >
      <MenuList
        items={field.values.map((value) => ({
          label: formatValue(value, field),
          icon: value === menu?.current ? Check : undefined,
          onSelect: () => {
            if (value !== menu?.current) onCommit(value);
          },
        }))}
        onClose={() => setMenu(null)}
      />
    </Popover>
  );
}
