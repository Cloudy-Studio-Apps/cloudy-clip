import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import type { Place, StorageLow, StorageReport } from "./storage.types";

/** Both places, every kind with its size, and the previous folders. */
export const getStorage = () => invoke<StorageReport>("storage_get");

/** Moves a place to `path`, or back to the default with null. */
export const setFolder = (place: Place, path: string | null) =>
  invoke<StorageReport>("storage_set_folder", { place, path });

/** Clears one clearable kind. */
export const clearKind = (kind: string) =>
  invoke<StorageReport>("storage_clear", { kind, place: null });

/** Clears every clearable kind of a place, in one call. */
export const clearPlace = (place: Place) =>
  invoke<StorageReport>("storage_clear", { kind: null, place });

/** Clears the kind folders inside a previous folder. */
export const clearPrevious = (path: string) =>
  invoke<StorageReport>("storage_clear_previous", { path });

/** Takes a folder off the previous list, leaving its files. */
export const forgetPrevious = (path: string) =>
  invoke<StorageReport>("storage_forget_previous", { path });

/** Asks for a folder, starting at `current`. Null when cancelled. */
export async function pickFolder(current: string): Promise<string | null> {
  const picked = await open({ directory: true, multiple: false, defaultPath: current });
  return typeof picked === "string" ? picked : null;
}

/** Listens for the low-space event. */
export const onLow = (handler: (low: StorageLow) => void): Promise<UnlistenFn> =>
  listen<StorageLow>("storage-low", (e) => handler(e.payload));
