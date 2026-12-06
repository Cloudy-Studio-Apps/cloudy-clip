/** Where files go: the cache (rebuildable) or the render files (finished exports). */
export type Place = "cache" | "render";

/** One place as the Storage section shows it. */
export interface PlaceInfo {
  place: Place;
  /** The folder in use. */
  folder: string;
  /** The folder the user picked, if any. */
  chosen: string | null;
  isDefault: boolean;
  /** The chosen folder failed its probe, so the default is in use. */
  fallback: boolean;
  freeBytes: number;
  totalBytes: number;
}

/** One declared kind and what its folder holds. */
export interface KindUsage {
  id: string;
  place: Place;
  label: string;
  description: string;
  clearable: boolean;
  bytes: number;
  /** Bytes Clear would keep because something is using them. */
  inUseBytes: number;
}

/** A folder files were moved away from. `bytes` is null when it isn't found. */
export interface PreviousFolder {
  folder: string;
  bytes: number | null;
}

/** Everything the Storage section shows. */
export interface StorageReport {
  places: PlaceInfo[];
  kinds: KindUsage[];
  previous: PreviousFolder[];
}

/** Payload of the `storage-low` event. */
export interface StorageLow {
  place: Place;
  freeBytes: number;
  folder: string;
}
