import { createStore, type StoreApi } from "zustand/vanilla";
import type { KeyframeViewState, OwnerOf, ScreenPoint } from "./keyframe.types";
import { findKeys } from "./logic/picking";

/**
 * The panel's state, per kernel and never in history. The popover that edits the selected keys closes
 * when the selection changes, whoever changes it.
 */
export function createKeyframeView(): StoreApi<KeyframeViewState> {
  const view = createStore<KeyframeViewState>(() => ({
    mode: "normal",
    last: "keys",
    maximized: false,
    scope: "selected",
    folded: [],
    selection: [],
    nudged: null,
    editing: null,
    shown: [],
    primary: null,
    panelHeight: null,
    focused: false,
    motionPath: true,
  }));
  view.subscribe((now, before) => {
    if (now.selection === before.selection || now.editing !== before.editing) return;
    if (now.editing) view.setState({ editing: null });
  });
  return view;
}

/** Opens the popover that edits the selected keys, at a point on screen. Nothing with no key selected. */
export function openKeyEditor(view: StoreApi<KeyframeViewState>, at: ScreenPoint): void {
  if (view.getState().selection.length > 0) view.setState({ editing: at });
}

/** Drops the selected keys that no longer exist (after an undo, or an agent's delete). */
export function pruneSelection(view: StoreApi<KeyframeViewState>, ownerOf: OwnerOf): void {
  const { selection } = view.getState();
  const kept = findKeys(ownerOf, selection).map(({ ref }) => ref);
  if (kept.length !== selection.length) view.setState({ selection: kept });
}

/** Drops the selected keys of owners the panel doesn't list. */
export function keepListed(view: StoreApi<KeyframeViewState>, listed: ReadonlySet<string>): void {
  const { selection } = view.getState();
  const kept = selection.filter((ref) => listed.has(ref.ownerId));
  if (kept.length !== selection.length) view.setState({ selection: kept });
}
