import { useMemo, type RefObject } from "react";
import { MICROS_PER_SECOND, notify, useKernel, useModule, report } from "@/core";
import type { KeyRef } from "@/modules/animation";
import { previewRef } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { timelineRef, timeToPx, useTimelineScope } from "@/modules/timeline";
import { copyKeys, pasteKeys } from "../keyframe.clipboard.commands";
import { setEase } from "../keyframe.ease.commands";
import { removeKeys } from "../keyframe.edit.commands";
import { PANEL_HEADER_WIDTH } from "../keyframe.layout";
import { keyframeRef } from "../keyframe.ref";
import { scaleKeys } from "../keyframe.scale.command";
import type { KeyActions, PanelActions, PanelOwner } from "../keyframe.types";
import { spanEnd } from "../logic/range";
import { pasteTargets } from "../logic/scope";
import { selectionSpan } from "../logic/stretch";
import { useCurrentOwnerOf } from "./owner.hook";

/** Room left around the clips when Fit zooms to them, in px. */
const FIT_MARGIN = 24;

/** The actions on the selected keys, for the panel and the menus. Commands run on the bus. */
export function useKeyActions(): KeyActions {
  const { bus } = useKernel();
  const { view } = useModule(keyframeRef);
  const ownerOf = useCurrentOwnerOf();

  return useMemo(() => {
    const selected = () => view.getState().selection;
    return {
      copy() {
        const keys = selected();
        if (keys.length > 0) void bus.run(copyKeys, { keys }).then(report);
      },
      remove() {
        const keys = selected();
        if (keys.length > 0) void bus.run(removeKeys, { keys }).then(report);
      },
      reverse() {
        const keys = selected();
        const span = selectionSpan(ownerOf, keys);
        if (!span) return;
        const pivot = Math.round((span.start + span.end) / 2);
        void bus.run(scaleKeys, { keys, pivot, factor: -1 }).then(report);
      },
      ease(id) {
        const keys = selected();
        if (keys.length > 0) {
          void bus.run(setEase, { changes: keys.map((key) => ({ key, ease: id })) }).then(report);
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
          // The command's own text is for agents.
          if (!result.ok && result.error.code === "keyframe.no_target") {
            return notify("info", "Those keys don't fit what is selected.");
          }
          report(result);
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
        const room = panel.clientWidth - PANEL_HEADER_WIDTH - FIT_MARGIN * 2;
        if (room <= 0 || end <= start) return;
        timeline.setZoom((room / (end - start)) * MICROS_PER_SECOND);
        const zoom = timeline.view.getState().pxPerSecond;
        timeline.setScrollLeft(Math.max(0, timeToPx(start, zoom) - FIT_MARGIN));
      },
    };
  }, [bus, view, playback, timeline, project, scope, rows, root, keyActions, ownerOf]);
}
