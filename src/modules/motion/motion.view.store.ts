import { createStore, type StoreApi } from "zustand/vanilla";
import type { MotionViewState } from "./motion.types";

/** What the Animation tab shows, per kernel and never in history. */
export const createMotionView = (): StoreApi<MotionViewState> =>
  createStore<MotionViewState>(() => ({
    part: "in",
    choosing: false,
    category: null,
    order: "forward",
    made: {},
    picture: null,
  }));
