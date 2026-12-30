import { useCallback } from "react";
import { notify, useKernel, useModule } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { EASE_KINDS } from "@/modules/project";
import type { PanelActions } from "../keyframe.actions.types";
import { setKey } from "../keyframe.edit.commands";
import { toPoints } from "../keyframe.points.command";
import { keyframeRef } from "../keyframe.ref";
import { timeBetween } from "../logic/moves";
import { findKey, rowId } from "../logic/picking";
import { pressKeys } from "./grips/press";
import { useCurrentOwnerOf } from "./owner.hook";

/**
 * Adds a point to the curve after a key, or makes it of points, and selects them
 * (`PanelActions.addPoint`).
 */
export function useAddPoint(): PanelActions["addPoint"] {
  const { bus } = useKernel();
  const { view } = useModule(keyframeRef);
  const ownerOf = useCurrentOwnerOf();

  return useCallback(
    async (segment, at) => {
      const { ownerId, path } = segment;
      const found = findKey(ownerOf, segment);
      const next = found?.track.keys[found.track.keys.indexOf(found.key) + 1];
      if (!found || !next) return;
      const select = (keys: readonly KeyRef[]) =>
        pressKeys({ view }, rowId(ownerId, path), keys, false);
      const { ease } = found.key;
      if (ease && EASE_KINDS[ease.kind].points) {
        const made = await bus.run(toPoints, { keys: [segment] });
        if (made.ok) select(made.value.keys);
        return;
      }
      if (ease && EASE_KINDS[ease.kind].uncuttable) {
        return notify(
          "info",
          "A point here would change how this curve moves. Choose another curve first, like Ease.",
        );
      }
      const time = timeBetween(found.owner, found.key, next, at);
      if (time === undefined) {
        return notify("info", "These two keys are too close for a point between them.");
      }
      const made = await bus.run(setKey, { ownerId, path, at: time });
      if (made.ok) select([{ ownerId, path, keyId: made.value.key }]);
    },
    [bus, view, ownerOf],
  );
}
