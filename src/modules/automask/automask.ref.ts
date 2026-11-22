import { defineModuleRef } from "@/core";
import type { AutomaskApi } from "./automask.types";

/** Handle of the automask module: pass it to `require` / `useModule`. */
export const automaskRef = defineModuleRef<AutomaskApi>("automask");
