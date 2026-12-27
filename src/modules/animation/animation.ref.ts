import { defineModuleRef } from "@/core";
import type { AnimationApi } from "./animation.types";

/** Handle of the animation module: pass it to `require` / `useModule`. */
export const animationRef = defineModuleRef<AnimationApi>("animation");
