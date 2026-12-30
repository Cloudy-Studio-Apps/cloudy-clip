import { useCallback, useEffect, type RefObject } from "react";
import { useModule } from "@/core";
import { clampToOwner, type KeyOwner } from "@/modules/animation";
import { previewRef } from "@/modules/preview";
import { trackValue, type KeyTrack } from "@/modules/project";
import type { ValueCellHandle } from "../keyframe.cell.types";
import { keyframeRef } from "../keyframe.ref";
import { previewEdit } from "../logic/edits";
import { useCurrentOwnerOf } from "./owner.hook";

/**
 * A row's value at the playhead, with what a held value nudge shows of its keys: returns it for a render,
 * and writes it to the cell as the clock and the nudge go, with no render.
 */
export function useRowValue(
  owner: KeyOwner,
  path: string,
  track: KeyTrack,
  cell: RefObject<ValueCellHandle | null>,
) {
  const { playback } = useModule(previewRef);
  const { view } = useModule(keyframeRef);
  const ownerOf = useCurrentOwnerOf();

  // Off the row's own track: `owner.read` builds the whole animated clip, too slow per row.
  const valueOf = useCallback(
    (of: KeyTrack) => {
      const edit = view.getState().nudged?.edit;
      const shown = edit?.values.size
        ? previewEdit([{ owner, path, track: of }], edit)[0]!.track
        : of;
      return trackValue(shown, owner.toKeyTime(clampToOwner(owner, playback.getTime())));
    },
    [owner, path, playback, view],
  );

  useEffect(
    () => playback.onTime(() => cell.current?.show(valueOf(track))),
    [playback, cell, valueOf, track],
  );
  useEffect(
    () =>
      view.subscribe(({ nudged }, { nudged: before }) => {
        if (nudged === before || !(nudged?.edit.values.size || before?.edit.values.size)) return;
        // The track as saved: on release the row may not have rendered with it yet.
        const current = ownerOf(owner.id)?.animation[path];
        if (current) cell.current?.show(valueOf(current));
      }),
    [view, ownerOf, owner, path, cell, valueOf],
  );

  return valueOf(track);
}
