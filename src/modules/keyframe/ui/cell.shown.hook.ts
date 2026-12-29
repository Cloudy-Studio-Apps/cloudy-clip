import { useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef } from "react";
import type { KeyValue } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { CellShown, ValueCellProps } from "../keyframe.cell.types";
import { formatValue } from "../logic/format";

/**
 * What a cell shows: its `value`, then whatever its owner writes through `ref` with no render (the
 * clock does). A value being dragged is `held`: what comes meanwhile is painted once it is let go.
 */
export function useCellShown(
  { ref, value }: Pick<ValueCellProps, "ref" | "value">,
  paint: (value: KeyValue | undefined) => void,
): CellShown {
  const state = useRef({ value, held: false });
  const show = useCallback(
    (next: KeyValue | undefined) => {
      state.current.value = next;
      if (!state.current.held) paint(next);
    },
    [paint],
  );
  useLayoutEffect(() => show(value), [show, value]);
  useImperativeHandle(ref, () => ({ show }), [show]);
  return useMemo(
    () => ({
      read: () => state.current.value,
      hold(next) {
        state.current.held = true;
        paint(next);
      },
      release() {
        state.current.held = false;
        paint(state.current.value);
      },
    }),
    [paint],
  );
}

/** `useCellShown` for a value that is words: put `text` on the element they go in. */
export function useCellText<E extends HTMLElement>({
  field,
  ref,
  value,
}: Pick<ValueCellProps, "field" | "ref" | "value">) {
  const text = useRef<E>(null);
  const paint = useCallback(
    (next: KeyValue | undefined) => {
      if (text.current)
        text.current.textContent =
          next === undefined ? "" : formatValue(next, field, keyframeConfig.cell.rowDecimals);
    },
    [field],
  );
  return { text, shown: useCellShown({ ref, value }, paint) };
}
