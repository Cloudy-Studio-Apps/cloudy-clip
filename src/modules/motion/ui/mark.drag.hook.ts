import { useCallback, type PointerEvent, type RefObject } from "react";
import { useKernel, useModule, type Micros } from "@/core";
import { previewRef } from "@/modules/preview";
import { projectRef, type Clip } from "@/modules/project";
import { startEdgeDrag, timelineRef, type DragEdge } from "@/modules/timeline";
import { depthOf, lengthTo, markVars } from "../logic/marks";
import { setMotion } from "../motion.commands";
import { motionRef } from "../motion.ref";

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
      if (!timeline.view.getState().selection.includes(clip.id)) timeline.selectClip(clip.id);
      motion.view.setState({ part: edge, choosing: false, category: null });

      // The clip as it is saved now: an undo or an agent may have changed it meanwhile.
      const saved = () => project.getState().clips[clip.id];
      /** With the part's line this far from its edge, or as it is saved. */
      const show = (line: Micros | null) => {
        const now = saved();
        const live =
          line !== null && now?.motion?.[edge]
            ? motion.changed(project.getState(), now, {
                part: edge,
                duration: lengthTo(now, edge, line),
              })
            : undefined;
        preview.previewProps(clip.id, live ? { motion: live } : null);
        if (!now) return;
        const { pxPerSecond } = timeline.view.getState();
        const vars = markVars(live ? { ...now, motion: live } : now, pxPerSecond);
        for (const [name, value] of Object.entries(vars)) {
          root.current?.style.setProperty(name, value);
        }
      };
      const current = depthOf(clip, edge).line;
      startEdgeDrag({
        down: e.nativeEvent,
        edge,
        current,
        duration: clip.duration,
        pxPerSecond: timeline.view.getState().pxPerSecond,
        onPreview: (line) => show(line === current ? null : line),
        onDrop(line) {
          const now = saved();
          // Taken away while it was held.
          if (!now?.motion?.[edge]) return show(null);
          const duration = lengthTo(now, edge, line);
          void bus
            .run(setMotion, { clipIds: [clip.id], part: edge, duration })
            .then(() => show(null));
        },
      });
    },
    [bus, motion, preview, project, root, timeline],
  );
}
