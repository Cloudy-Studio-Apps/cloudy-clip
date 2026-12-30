import { useSyncExternalStore } from "react";
import { useModule } from "@/core";
import { keyframeRef } from "../keyframe.ref";

/** Every curve a key can take, built-in, addons' and saved. Renders again when one changes. */
export function useCurves() {
  const { curves } = useModule(keyframeRef);
  return useSyncExternalStore(curves.subscribe, curves.list);
}
