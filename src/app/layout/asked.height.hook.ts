import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import type { AskHeight } from "@/core";
import { ASKED_HEIGHT_VAR, askedHeight } from "./layout.sizes";

/**
 * What the timeline's region gives to `RegionHeight`: writes the tallest height asked for on the grid, under
 * the one the user dragged, and takes it away with its last asker. Nothing renders.
 */
export function useAskedHeight(gridRef: RefObject<HTMLElement | null>): AskHeight {
  const asked = useRef(new Map<symbol, number>());
  const write = useCallback(() => {
    const style = gridRef.current?.style;
    const heights = [...asked.current.values()];
    if (heights.length === 0) style?.removeProperty(ASKED_HEIGHT_VAR);
    else style?.setProperty(ASKED_HEIGHT_VAR, askedHeight(Math.max(...heights)));
  }, [gridRef]);
  // What sits in the grid from the start asks before the grid is there.
  useLayoutEffect(write, [write]);
  return useCallback(
    (px) => {
      const id = Symbol();
      asked.current.set(id, px);
      write();
      return () => {
        asked.current.delete(id);
        write();
      };
    },
    [write],
  );
}
