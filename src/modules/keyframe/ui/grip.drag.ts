import type { CommandBus } from "@/core";
import { startDrag } from "@/ui";
import { changeKeys } from "../keyframe.change.command";
import { setEase } from "../keyframe.ease.commands";
import { moveKeys } from "../keyframe.edit.commands";
import type { GraphEdit, GripDragOptions } from "../keyframe.grips.types";
import type { OwnerOf } from "../keyframe.types";
import { previewEdit } from "../logic/edits";
import { findKey, findKeys, parseRef, refId } from "../logic/picking";

/**
 * Drags a grip: what its `pull` gives shows once per animation frame, on the scales the press found,
 * with `readout` saying where it is, and is saved on release; both stay until that is done. Escape
 * cancels.
 */
export function startGripDrag({
  event,
  grip,
  spot,
  scene,
  panel,
  state,
  redraw,
  readout,
  snap,
  save,
}: GripDragOptions): void {
  const frozen = new Map(scene.curves.map((curve) => [curve.id, curve.scale]));
  const base = state.current.sources;
  let edit: GraphEdit | undefined;
  const show = (next: GraphEdit | undefined) => {
    edit = next;
    const preview = next && { sources: previewEdit(base, next), frozen };
    state.current = { ...state.current, preview };
    redraw();
  };
  const clear = () => {
    show(undefined);
    readout.current?.hide();
  };

  startDrag({
    event,
    perFrame: true,
    onMove(dx, dy, e) {
      const move = { dx, dy, shift: e.shiftKey, snap: snap(e.ctrlKey || e.metaKey) };
      show(grip.pull(spot, scene, move));
      const text = edit && grip.says(spot, edit);
      if (text === undefined) readout.current?.hide();
      else readout.current?.show(text, e);
    },
    onEnd(dragged) {
      if (!dragged) grip.click?.(spot, panel);
      else if (edit) void save(edit).then(clear);
    },
    onCancel: clear,
  });
}

/**
 * Writes an edit as one step, without the keys that are gone meanwhile (an agent can remove them);
 * nothing when it changes nothing.
 */
export async function saveEdit(bus: CommandBus, ownerOf: OwnerOf, edit: GraphEdit): Promise<void> {
  const { delta, values } = edit;
  const found = findKeys(ownerOf, edit.keys).map(({ ref }) => ({
    ref,
    value: values.get(refId(ref)),
  }));
  const moves = delta !== 0 || found.some(({ value }) => value !== undefined);
  const keys = (moves ? found : []).map(({ ref, value }) =>
    value === undefined ? ref : { ...ref, value },
  );
  const changes = [...edit.eases].flatMap(([id, ease]) => {
    const key = parseRef(id);
    return key && findKey(ownerOf, key) ? [{ key, ease }] : [];
  });
  const [change] = changes;
  if (keys.length > 0 && change) {
    await bus.run(changeKeys, {
      keys,
      delta,
      value: [...values.values()][0],
      ease: change.ease,
      easeKeys: changes.map(({ key }) => key),
    });
  } else if (keys.length > 0) await bus.run(moveKeys, { keys, delta });
  else if (change) await bus.run(setEase, { changes });
}
