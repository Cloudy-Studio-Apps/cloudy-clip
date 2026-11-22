import { definePoint } from "@/core";
import type { MaskRowAction, MaskTool } from "./mask.types";

/** Buttons the Mask tab shows after Pen and Freehand. */
export const maskTools = definePoint<MaskTool>("mask.tools", { keyOf: (t) => t.id });

/** Entries a mask row's menu shows before Color, for the masks they apply to. */
export const maskRowActions = definePoint<MaskRowAction>("mask.rowActions", {
  keyOf: (a) => a.id,
});
