/** What the tab's own controls need and a property control isn't given: the part and the clip's picture. */
import { createContext, useContext } from "react";
import type { MotionTabValue } from "../motion.tab.types";

export const MotionTabContext = createContext<MotionTabValue | null>(null);

/** The part and the picture of the tab around, or null outside it. */
export const useMotionTab = () => useContext(MotionTabContext);
