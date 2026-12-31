import { defineModuleRef } from "@/core";
import type { SpaceApi } from "./space.types";

/** Handle of the space module: pass it to `require` / `useModule`. */
export const spaceRef = defineModuleRef<SpaceApi>("space");
