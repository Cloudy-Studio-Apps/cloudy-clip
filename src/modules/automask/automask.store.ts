import { z } from "zod";
import { createStore } from "zustand/vanilla";
import { createSavedStore } from "@/core";
import type { StoreApi } from "zustand/vanilla";
import type { AutomaskSettings, AutomaskStatus, AutomaskUi } from "./automask.types";

const settingsSchema = z.object({
  device: z.enum(["auto", "gpu", "cpu"]),
  defaultQuality: z.enum(["faster", "better"]),
});

/** The user's choices, kept in `localStorage` under `automask.settings`. */
export function createAutomaskSettings(): StoreApi<AutomaskSettings> {
  return createSavedStore<AutomaskSettings>("automask.settings", settingsSchema, {
    device: "auto",
    defaultQuality: "faster",
  });
}

/** Work state of the masks of one kernel: empty at start. */
export function createAutomaskStatus(): StoreApi<AutomaskStatus> {
  return createStore<AutomaskStatus>(() => ({ masks: {} }));
}

/** View state of one kernel. */
export function createAutomaskUi(): StoreApi<AutomaskUi> {
  return createStore<AutomaskUi>(() => ({
    picking: null,
    view: "overlay",
    tool: "add",
    follow: true,
    converting: null,
    live: {},
  }));
}
