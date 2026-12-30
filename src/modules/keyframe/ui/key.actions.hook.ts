import { useMemo } from "react";
import { notify, useKernel, useModule } from "@/core";
import { copyKeys } from "../keyframe.clipboard.commands";
import { setEase } from "../keyframe.ease.commands";
import { removeKeys } from "../keyframe.edit.commands";
import { keyframeRef } from "../keyframe.ref";
import { scaleKeys } from "../keyframe.scale.command";
import { setSide } from "../keyframe.side.command";
import type { KeyActions } from "../keyframe.actions.types";
import { handleRemoval } from "../logic/handles";
import { findKeys } from "../logic/picking";
import { selectedCurves } from "../logic/segments";
import { selectionSpan } from "../logic/stretch";
import { sideState } from "../logic/switches";
import { useCurrentOwnerOf } from "./owner.hook";

/**
 * The actions on the selected keys, for the panel and the strip. Commands run on the bus; the shell
 * shows a failed one's message, so nothing here does.
 */
export function useKeyActions(): KeyActions {
  const { bus } = useKernel();
  const { view } = useModule(keyframeRef);
  const ownerOf = useCurrentOwnerOf();

  return useMemo(() => {
    const selected = () => view.getState().selection;
    return {
      async cut() {
        const keys = selected();
        if (keys.length === 0) return;
        const copied = await bus.run(copyKeys, { keys });
        if (copied.ok) await bus.run(removeKeys, { keys });
      },
      copy() {
        const keys = selected();
        if (keys.length > 0) void bus.run(copyKeys, { keys });
      },
      remove() {
        const { selection: keys, handle } = view.getState();
        if (handle) {
          const changes = handleRemoval(ownerOf, keys, handle);
          // Gone after an undo: this press only lets go of it, so it never deletes a key by surprise.
          if (!changes) view.setState({ handle: null });
          else if (changes.length > 0) void bus.run(setEase, { changes });
          return;
        }
        if (keys.length > 0) void bus.run(removeKeys, { keys });
      },
      reverse() {
        const keys = selected();
        const span = selectionSpan(ownerOf, keys);
        if (!span) return;
        const pivot = Math.round((span.start + span.end) / 2);
        void bus.run(scaleKeys, { keys, pivot, factor: -1 });
      },
      ease(id) {
        const keys = selectedCurves(ownerOf, selected());
        if (keys.length > 0) {
          void bus.run(setEase, { changes: keys.map((key) => ({ key, ease: id })) });
        }
      },
      async switchSides(what, sides) {
        const found = findKeys(ownerOf, selected());
        const { on, why } = sideState(found, sides, what);
        if (why !== undefined) return notify("info", why);
        const made = await bus.run(setSide, {
          keys: found.map(({ ref }) => ref),
          side: sides.length > 1 ? "both" : sides[0]!,
          [what.input]: !on,
        });
        const { selection, handle } = view.getState();
        // A picked handle with nothing left to take off went with the switch.
        if (made.ok && handle && !handleRemoval(ownerOf, selection, handle)?.length) {
          view.setState({ handle: null });
        }
      },
    };
  }, [bus, view, ownerOf]);
}
