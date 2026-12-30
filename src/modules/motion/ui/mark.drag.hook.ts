import { useCallback, type PointerEvent, type RefObject } from "react";
import { MICROS_PER_SECOND, useKernel, useModule, type Micros } from "@/core";
import { previewRef } from "@/modules/preview";
import { projectRef, type Clip } from "@/modules/project";
import { startEdgeDrag, timelineRef, type DragEdge } from "@/modules/timeline";
import { gripLength, markVars } from "../logic/marks";
import { setMotion } from "../motion.commands";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";

/** The shortest a drag leaves a part: what the tab's slider starts at. */
const least = motionConfig.timing.edge.min * MICROS_PER_SECOND;

/**
 * Drags how long a clip's In or Out takes. The marks inside `root` and the picture follow it without a render;
 * the release is one `motion.set`, Escape puts both back. The press selects the clip and its part.
 */
export function useMarkDrag(root: RefObject<HTMLElement | null>) {
  const { bus } = useKernel();
  const project = useModule(projectRef).store;
  const timeline = useModule(timelineRef);
  const preview = useModule(previewRef);
  const motion = useModule(motionRef);
  return useCallback(
    (e: PointerEvent, clip: Clip, edge: DragEdge) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      const { pxPerSecond } = timeline.view.getState();
      if (!timeline.view.getState().selection.includes(clip.id)) timeline.selectClip(clip.id);
      motion.view.setState({ part: edge, choosing: false, category: null });

      /** With a length, or as it is saved now: an undo or an agent may have changed it meanwhile. */
      const show = (duration: Micros | null) => {
        const state = project.getState();
        const now = state.clips[clip.id];
        const live =
          duration !== null && now?.motion?.[edge]
            ? motion.changed(state, now, { part: edge, duration })
            : undefined;
        preview.previewProps(clip.id, live ? { motion: live } : null);
        if (!now) return;
        const vars = markVars(live ? { ...now, motion: live } : now, pxPerSecond);
        for (const [name, value] of Object.entries(vars)) {
          root.current?.style.setProperty(name, value);
        }
      };
      const current = gripLength(clip, edge);
      const within = (length: Micros) => Math.max(least, length);
      startEdgeDrag({
        down: e.nativeEvent,
        edge,
        current,
        duration: clip.duration,
        pxPerSecond,
        onPreview: (length) => show(length === current ? null : within(length)),
        onDrop(length) {
          const change = { clipIds: [clip.id], part: edge, duration: within(length) };
          void bus.run(setMotion, change).then(() => show(null));
        },
      });
    },
    [bus, motion, preview, project, root, timeline],
  );
}
