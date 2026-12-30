import { defineModuleRef } from "@/core";
import type { MotionApi } from "./motion.types";

/** Handle of the motion module: pass it to `require` / `useModule`. */
export const motionRef = defineModuleRef<MotionApi>("motion");
