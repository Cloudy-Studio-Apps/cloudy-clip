/**
 * Storage module: the Storage section of Settings (cache and render folders, sizes, clearing)
 * and the low-space notice.
 * @module storage
 */
export type { KindUsage, Place, PlaceInfo, PreviousFolder, StorageReport } from "./storage.types";

/** Module definition, loaded by the app shell. */
export { storageModule } from "./storage.module";
/** Handle for `require(storageRef)`. */
export { storageRef } from "./storage.ref";
