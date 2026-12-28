import { keyframeConfig } from "./keyframe.config";
import { createStore, type StoreApi } from "zustand/vanilla";
import type { KeyframeViewState, OwnerOf } from "./keyframe.types";
import { findKey } from "./logic/picking";

/** The panel's state, per kernel and never in history. */
export function createKeyframeView(): StoreApi<KeyframeViewState> {
  return createStore<KeyframeViewState>(() => ({
    mode: "normal",
    last: "keys",
    maximized: false,
    scope: "selected",
    folded: [],
    selection: [],
    shown: [],
    primary: null,
    panelHeight: keyframeConfig.panel.height,
    focused: false,
    motionPath: true,
  }));
}

/** Drops the selected keys that no longer exist (after an undo, or an agent's delete). */
export function pruneSelection(view: StoreApi<KeyframeViewState>, ownerOf: OwnerOf): void {
  const { selection } = view.getState();
  const kept = selection.filter((ref) => findKey(ownerOf, ref));
  if (kept.length !== selection.length) view.setState({ selection: kept });
}

/** Drops the selected keys of owners the panel doesn't list. */
export function keepListed(view: StoreApi<KeyframeViewState>, listed: ReadonlySet<string>): void {
  const { selection } = view.getState();
  const kept = selection.filter((ref) => listed.has(ref.ownerId));
  if (kept.length !== selection.length) view.setState({ selection: kept });
}
