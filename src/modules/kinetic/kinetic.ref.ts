import { defineModuleRef } from "@/core";
import type { KineticApi } from "./kinetic.types";

/** Handle of the kinetic module: pass it to `require` / `useModule`. */
export const kineticRef = defineModuleRef<KineticApi>("kinetic");
