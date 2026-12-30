import { deepEqual, matchKeybinding, undoShortcut, type CommandBus } from "@/core";
import { startDrag } from "@/ui";
import { changeKeys } from "../keyframe.change.command";
import { setEase } from "../keyframe.ease.commands";
import { moveKeys, setKeyValues } from "../keyframe.edit.commands";
import type { GraphEdit, GripDragOptions, ShowEdit } from "../keyframe.grips.types";
import type { OwnerOf } from "../keyframe.types";
import { previewEdit } from "../logic/edits";
import { findKey, findKeys, parseRef, refId } from "../logic/picking";

/** The key presses that drop a drag on the graph: Escape, and undo, which then undoes nothing. */
export const cancelsDrag = (event: KeyboardEvent): boolean =>
  event.key === "Escape" || matchKeybinding([undoShortcut], event) !== undefined;

/** Begins to show edits on the graph, on the scales and over the curves it has now. */
export function startPreview({
  scene,
  state,
  redraw,
}: Pick<GripDragOptions, "scene" | "state" | "redraw">): ShowEdit {
  const frozen = new Map(scene.curves.map((curve) => [curve.id, curve.scale]));
  const base = state.current.sources;
  return (edit) => {
    const preview = edit && { edit, sources: previewEdit(base, edit), frozen };
    state.current = { ...state.current, preview };
    redraw();
  };
}

/**
 * Drags a grip: what its `pull` gives shows once per animation frame, on the scales the press found,
 * with `readout` saying where it is, and is saved on release; both stay until that is done. Escape
 * cancels, and so does undo, which then undoes nothing: the edit it would take back is out of sight.
 */
export function startGripDrag({
  event,
  grip,
  spot,
  x,
  y,
  scene,
  panel,
  state,
  redraw,
  readout,
  snap,
  save,
}: GripDragOptions): void {
  const preview = startPreview({ scene, state, redraw });
  let edit: GraphEdit | undefined;
  const show: ShowEdit = (next) => {
    edit = next;
    preview(next);
  };
  const clear = () => {
    show(undefined);
    readout.current?.hide();
  };

  startDrag({
    event,
    perFrame: true,
    onMove(dx, dy, e) {
      const move = { x, y, dx, dy, shift: e.shiftKey, snap: snap(e.ctrlKey || e.metaKey) };
      show(grip.pull(spot, scene, move));
      const text = edit && grip.says(spot, edit);
      if (text === undefined) readout.current?.hide();
      else readout.current?.show(text, e);
    },
    onEnd(dragged) {
      if (!dragged) grip.click?.(spot, panel);
      else if (edit) void save(edit).then(clear);
    },
    cancelsOn: cancelsDrag,
    onCancel: clear,
  });
}

/**
 * Writes an edit as one step, without the keys that are gone meanwhile (an agent can remove them);
 * nothing when it changes nothing. Without a change of time no key is moved, only given its value: a moved
 * one replaces what is within half a frame of it.
 */
export async function saveEdit(bus: CommandBus, ownerOf: OwnerOf, edit: GraphEdit): Promise<void> {
  const { delta, values } = edit;
  const keys = findKeys(ownerOf, edit.keys).flatMap(({ ref }) => {
    const value = values.get(refId(ref));
    if (value !== undefined) return [{ ...ref, value }];
    return delta === 0 ? [] : [ref];
  });
  const changes = [...edit.eases].flatMap(([id, ease]) => {
    const key = parseRef(id);
    const found = key && findKey(ownerOf, key);
    return found && !deepEqual(found.key.ease, ease) ? [{ key, ease }] : [];
  });
  if (keys.length > 0 && changes.length > 0) {
    const easeKeys = changes.map(({ key, ease }) => ({ ...key, ease }));
    await bus.run(changeKeys, { keys, delta, easeKeys });
  } else if (keys.length > 0 && delta === 0) await bus.run(setKeyValues, { keys });
  else if (keys.length > 0) await bus.run(moveKeys, { keys, delta });
  else if (changes.length > 0) await bus.run(setEase, { changes });
}
