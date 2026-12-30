import { createStore, type StoreApi } from "zustand/vanilla";
import type { KeyframeViewState, OwnerOf, ScreenPoint } from "./keyframe.types";
import { findKeys } from "./logic/picking";
import { FIT } from "./logic/scale";

/**
 * The panel's state, per kernel and never in history. The popover that edits the selected keys closes
 * when the selection changes, whoever changes it, and the picked handle is let go then and when Curves goes.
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
    handle: null,
    pinned: [],
    primary: null,
    graph: "value",
    valueZoom: FIT,
    panelHeight: null,
    focused: false,
    motionPath: true,
  }));
  view.subscribe((now, before) => {
    const other = now.selection !== before.selection;
    if (other && now.editing && now.editing === before.editing) view.setState({ editing: null });
    const left = now.mode !== "curves";
    if (now.handle && (left || (other && now.handle === before.handle))) {
      view.setState({ handle: null });
    }
  });
  return view;
}

/** Opens the popover that edits the selected keys, at a point on screen. Nothing with no key selected. */
export function openKeyEditor(view: StoreApi<KeyframeViewState>, at: ScreenPoint): void {
  if (view.getState().selection.length > 0) view.setState({ editing: at });
}

/**
 * Drops the selected keys that no longer exist (after an undo, or an agent's delete). A picked handle
 * stays, made anew so the store keeps it: Delete then lets go of it instead of taking the keys left.
 */
export function pruneSelection(view: StoreApi<KeyframeViewState>, ownerOf: OwnerOf): void {
  const { selection, handle } = view.getState();
  const kept = findKeys(ownerOf, selection).map(({ ref }) => ref);
  if (kept.length !== selection.length) {
    view.setState({ selection: kept, handle: handle && { ...handle } });
  }
}

/** Drops the selected keys of owners the panel doesn't list. */
export function keepListed(view: StoreApi<KeyframeViewState>, listed: ReadonlySet<string>): void {
  const { selection } = view.getState();
  const kept = selection.filter((ref) => listed.has(ref.ownerId));
  if (kept.length !== selection.length) view.setState({ selection: kept });
}
