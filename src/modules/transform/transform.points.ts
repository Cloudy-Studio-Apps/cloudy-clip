import { definePoint } from "@/core";
import type { CanvasMove } from "./transform.types";

/** Who takes over a plain drag of a picture on the canvas (a clip on a path). The canvas tools read it. */
export const canvasMoves = definePoint<CanvasMove>("transform.canvasMoves", {
  keyOf: (move) => move.id,
});
