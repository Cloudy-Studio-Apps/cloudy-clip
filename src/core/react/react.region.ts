import { createContext, useContext, useLayoutEffect } from "react";
import type { AskHeight } from "../shell/shell.types";

/** How to ask for a height, given by the shell to what sits in a region whose height it owns. */
export const RegionHeight = createContext<AskHeight | null>(null);

/**
 * Asks the shell for a region of the layout at least this many px high, for as long as the component is
 * mounted and gives a number. A height the user dragged wins, and the preview keeps its least. It takes effect
 * before the next paint, and does nothing on a page, or in a region with no height of its own.
 */
export function useRegionHeight(px: number | undefined): void {
  const ask = useContext(RegionHeight);
  useLayoutEffect(() => (ask && px !== undefined ? ask(px) : undefined), [ask, px]);
}
