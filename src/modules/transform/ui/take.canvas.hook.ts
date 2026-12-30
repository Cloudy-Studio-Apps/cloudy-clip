import { useEffect } from "react";
import { useModule } from "@/core";
import { transformRef } from "../transform.ref";

/** Takes the canvas for a tool while it is `active` and mounted (`TransformApi.takeCanvas`). */
export function useTakeCanvas(owner: string, active = true): void {
  const { takeCanvas } = useModule(transformRef);
  useEffect(() => {
    if (!active) return;
    takeCanvas(owner, true);
    return () => takeCanvas(owner, false);
  }, [active, owner, takeCanvas]);
}
