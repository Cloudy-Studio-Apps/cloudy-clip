import { useMemo, type RefObject } from "react";
import { MICROS_PER_SECOND, notify, useKernel, useModule } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { previewRef } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { timelineRef, timeToPx, useTimelineScope } from "@/modules/timeline";
import { copyKeys, pasteKeys } from "../keyframe.clipboard.commands";
import { easeKeys, setEase } from "../keyframe.ease.commands";
import { removeKeys, setKeys } from "../keyframe.edit.commands";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import { scaleKeys } from "../keyframe.scale.command";
import type { KeyActions, PanelActions } from "../keyframe.actions.types";
import type { PanelOwner } from "../keyframe.types";
import { allSmooth, smoothChanges } from "../logic/handles";
import { spanEnd } from "../logic/range";
import { keysInScope, pasteTargets } from "../logic/scope";
import { selectedCurves } from "../logic/segments";
import { selectionSpan } from "../logic/stretch";
import { useCurrentOwnerOf } from "./owner.hook";

/** The row Add key works on: the primary one when it is listed, else the first. */
function targetRow(rows: readonly PanelOwner[], primary: string | null) {
  const listed = rows.flatMap(({ owner, fields }) =>
    fields.map((field) => ({ ownerId: owner.id, path: field.path })),
  );
  return listed.find((row) => `${row.ownerId}:${row.path}` === primary) ?? listed[0];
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
      copy() {
        const keys = selected();
        if (keys.length > 0) void bus.run(copyKeys, { keys });
      },
      remove() {
        const keys = selected();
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
  const ownerOf = useCurrentOwnerOf();

  return useMemo(() => {
    return {
      ...keyActions,
      add() {
        const row = targetRow(rows, view.getState().primary);
        if (!row) return;
        const at = playback.getTime();
        void bus.run(setKeys, { ownerId: row.ownerId, paths: [row.path], at });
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
        void bus.run(pasteKeys, { at: playback.getTime(), ownerIds }).then((result) => {
          if (result.ok) view.setState({ selection: result.value.keys });
        });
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
  }, [bus, view, playback, timeline, project, scope, rows, root, keyActions, ownerOf]);
}
