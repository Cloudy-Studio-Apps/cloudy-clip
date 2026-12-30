import { useMemo, type RefObject } from "react";
import { MICROS_PER_SECOND, notify, useKernel, useModule } from "@/core";
import { clampToOwner, type KeyRef } from "@/modules/animation";
import { previewRef, seek } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { timelineRef, timeToPx, useTimelineScope } from "@/modules/timeline";
import { copyKeys, pasteKeys } from "../keyframe.clipboard.commands";
import { duplicateKeys } from "../keyframe.duplicate.command";
import { easeKeys, setEase } from "../keyframe.ease.commands";
import { removeKeys, setKeys } from "../keyframe.edit.commands";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import { scaleKeys } from "../keyframe.scale.command";
import type { KeyActions, PanelActions } from "../keyframe.actions.types";
import type { PanelOwner } from "../keyframe.types";
import { openKeyEditor } from "../keyframe.view.store";
import { handleRemoval } from "../logic/handles";
import { earliestKey, movedKey } from "../logic/moves";
import { listedTimes, neighborTime } from "../logic/neighbor";
import { findKeys, rowId } from "../logic/picking";
import { spanEnd } from "../logic/range";
import { keysInScope, pasteTargets } from "../logic/scope";
import { selectedCurves } from "../logic/segments";
import { allSmooth, smoothChanges } from "../logic/smooth";
import { selectionSpan } from "../logic/stretch";
import { sideState, switched } from "../logic/switches";
import { editorPlace } from "./editor.place";
import { useNudge } from "./nudge.hook";
import { useCurrentOwnerOf } from "./owner.hook";

/**
 * The row Add key works on, of those listed: the selected keys' when they are all on one, else the
 * primary one, else the first.
 */
function targetRow(
  rows: readonly PanelOwner[],
  selection: readonly KeyRef[],
  primary: string | null,
) {
  const listed = rows.flatMap(({ owner, fields }) =>
    fields.map(({ path }) => ({ ownerId: owner.id, path, id: rowId(owner.id, path) })),
  );
  const picked = new Set(selection.map(({ ownerId, path }) => rowId(ownerId, path)));
  return (
    (picked.size === 1 && listed.find(({ id }) => picked.has(id))) ||
    (listed.find(({ id }) => id === primary) ?? listed[0])
  );
}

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
        const { why } = sideState(found, sides, what);
        if (why !== undefined) return notify("info", why);
        const made = await bus.run(setEase, { changes: switched(found, sides, what) });
        const { selection, handle } = view.getState();
        // A picked handle with nothing left to take off went with the switch.
        if (made.ok && handle && !handleRemoval(ownerOf, selection, handle)?.length) {
          view.setState({ handle: null });
        }
      },
    };
  }, [bus, view, ownerOf]);
}

/** The panel's actions over the keys it lists. Commands run on the bus; the view only selects. */
export function usePanelActions(
  rows: readonly PanelOwner[],
  root: RefObject<HTMLElement | null>,
): PanelActions {
  const { bus } = useKernel();
  const { view } = useModule(keyframeRef);
  const { playback } = useModule(previewRef);
  const timeline = useModule(timelineRef);
  const project = useModule(projectRef).store;
  const scope = useTimelineScope();
  const keyActions = useKeyActions();
  const nudge = useNudge(root);
  const ownerOf = useCurrentOwnerOf();

  return useMemo(() => {
    const selectMade = (made: { ok: true; value: { keys: KeyRef[] } } | { ok: false }) => {
      if (made.ok) view.setState({ selection: made.value.keys });
    };
    return {
      ...keyActions,
      nudge,
      add() {
        const { selection, primary } = view.getState();
        const row = targetRow(rows, selection, primary);
        if (!row) return;
        const at = playback.getTime();
        void bus.run(setKeys, { ownerId: row.ownerId, paths: [row.path], at });
      },
      jump(dir) {
        const time = neighborTime(listedTimes(rows), playback.getTime(), dir);
        if (time !== undefined) void bus.run(seek, { time });
      },
      edit(at) {
        const place = at ?? (root.current && editorPlace(root.current));
        if (place) openKeyEditor(view, place);
      },
      duplicate(delta) {
        const keys = view.getState().selection;
        const first = earliestKey(findKeys(ownerOf, keys));
        if (!first) return;
        const at = clampToOwner(first.owner, playback.getTime());
        const input = { keys, delta: delta ?? at - movedKey(first).time };
        void bus.run(duplicateKeys, input).then(selectMade);
      },
      smooth() {
        const { selection } = view.getState();
        const changes = smoothChanges(ownerOf, selection, !allSmooth(ownerOf, selection));
        if (changes.length > 0) void bus.run(setEase, { changes });
      },
      easeKeys(side) {
        const keys = keysInScope(project.getState(), ownerOf, view.getState().selection, scope);
        if (keys.length > 0) void bus.run(easeKeys, { keys, side });
      },
      paste() {
        // Onto what this timeline may touch: on a sound-scope one, no picture.
        const state = project.getState();
        const selected = timeline.view.getState().selection.flatMap((id) => state.clips[id] ?? []);
        const { selection } = view.getState();
        const ownerIds = pasteTargets(state, ownerOf, selected, selection, scope);
        if (ownerIds.length === 0) {
          return notify("info", "Select a clip or a volume line's key to paste onto.");
        }
        void bus.run(pasteKeys, { at: playback.getTime(), ownerIds }).then(selectMade);
      },
      selectAll() {
        const all: KeyRef[] = rows.flatMap(({ owner, fields }) =>
          fields.flatMap(({ path }) =>
            (owner.animation[path]?.keys ?? []).map((key) => ({
              ownerId: owner.id,
              path,
              keyId: key.id,
            })),
          ),
        );
        view.setState({ selection: all });
      },
      fit() {
        const panel = root.current;
        if (!panel || rows.length === 0) return;
        const start = Math.min(...rows.map(({ owner }) => owner.start));
        const end = Math.max(...rows.map(({ owner }) => spanEnd(owner)));
        const room =
          panel.clientWidth - keyframeConfig.panel.headerWidth - keyframeConfig.panel.fitMargin * 2;
        if (room <= 0 || end <= start) return;
        timeline.setZoom((room / (end - start)) * MICROS_PER_SECOND);
        const zoom = timeline.view.getState().pxPerSecond;
        timeline.setScrollLeft(Math.max(0, timeToPx(start, zoom) - keyframeConfig.panel.fitMargin));
      },
    };
  }, [bus, view, playback, timeline, project, scope, rows, root, keyActions, nudge, ownerOf]);
}
