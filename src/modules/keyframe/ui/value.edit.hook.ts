import { useLayoutEffect, useMemo } from "react";
import { useKernel, useModule } from "@/core";
import type { KeyField, KeyOwner } from "@/modules/animation";
import { pathPatch } from "@/modules/inspector";
import { pause, previewRef } from "@/modules/preview";
import type { KeyValue } from "@/modules/project";
import { setKey } from "../keyframe.edit.commands";
import { keyframeRef } from "../keyframe.ref";
import type { ValueEdit } from "../keyframe.cell.types";

/**
 * Edits a field's value at the playhead: `start` pauses playback, `live` only draws it, in a field that can (`KeyField.live`),
 * and `commit` sets one key there and selects it, unless something else was selected meanwhile (a
 * press on another key commits this one first). The preview is let go once that is stored, on
 * `cancel`, and when the row goes; a drag that outlives its row does nothing.
 */
export function useValueEdit(owner: KeyOwner, field: KeyField): ValueEdit {
  const { bus } = useKernel();
  const { playback, previewProps } = useModule(previewRef);
  const { view } = useModule(keyframeRef);
  const { id: ownerId } = owner;
  const { path, live = false } = field;

  const edit = useMemo(() => {
    const now = { mounted: false, drawn: false, edits: 0 };
    const cancel = () => {
      now.edits++;
      if (now.drawn) previewProps(ownerId, null);
      now.drawn = false;
    };
    return {
      mount() {
        now.mounted = true;
        return () => {
          now.mounted = false;
          cancel();
        };
      },
      start() {
        if (playback.isPlaying()) void bus.run(pause, {});
      },
      live(value: KeyValue) {
        if (!now.mounted || !live) return;
        now.edits++;
        now.drawn = true;
        previewProps(ownerId, pathPatch(path, value));
      },
      commit(value: KeyValue) {
        if (!now.mounted) return;
        const mine = ++now.edits;
        const { selection } = view.getState();
        const at = playback.getTime();
        void bus.run(setKey, { ownerId, path, at, value }).then((made) => {
          if (made.ok && now.mounted && view.getState().selection === selection) {
            view.setState({ selection: [{ ownerId, path, keyId: made.value.key }] });
          }
          // Another drag may have begun meanwhile.
          if (now.edits === mine) cancel();
        });
      },
      cancel,
    };
  }, [bus, view, playback, previewProps, ownerId, path, live]);
  useLayoutEffect(() => edit.mount(), [edit]);
  return edit;
}
