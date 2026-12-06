import { notify, useKernel, useModule } from "@/core";
import { previewRef } from "@/modules/preview";
import { projectRef, sourceSpan, speedOf } from "@/modules/project";
import { setAutoPrompt, trackAutoMask } from "../automask.commands";
import { automaskRef } from "../automask.ref";
import { stepProblem } from "../logic/problems";
import { timelineTime } from "../logic/time";

/** What the picking bar and keys do, on the clip and mask being picked (`ui.picking`). */
export function usePickingActions() {
  const { bus } = useKernel();
  const { ui, status } = useModule(automaskRef);
  const project = useModule(projectRef).store;
  const { playback } = useModule(previewRef);

  const fail = (result: { ok: boolean; error?: { message: string } }) => {
    if (!result.ok) notify("error", result.error?.message ?? "That didn't work.");
  };

  return {
    /** Leaves picking: the follower then wants the mask again (tracking starts if it has a range). */
    done: () => ui.setState({ picking: null }),
    /** Takes away the clicks of the frame under the playhead. */
    clear() {
      const picking = ui.getState().picking;
      if (!picking?.maskId) return;
      void bus
        .run(setAutoPrompt, {
          clipId: picking.clipId,
          maskId: picking.maskId,
          at: playback.getTime(),
          points: [],
        })
        .then(fail);
    },
    /** Moves the playhead to the previous (-1) or next (1) problem frame of the picked mask, or of `subject`. */
    problem(dir: 1 | -1, subject = ui.getState().picking) {
      const clip = subject && project.getState().clips[subject.clipId];
      const job = subject?.maskId
        ? status.getState().masks[`${subject.clipId}/${subject.maskId}`]
        : undefined;
      if (!clip || !job) return;
      const starts = job.problems.map((p) =>
        Math.min(timelineTime(clip, p.from), timelineTime(clip, p.to)),
      );
      const to = stepProblem(starts, playback.getTime(), dir);
      if (to !== undefined) playback.seek(to);
    },
    /** Tracks the mask earlier on the timeline (`back`), later (`fwd`) or the whole clip, and leaves picking. */
    track(side: "back" | "both" | "fwd") {
      const picking = ui.getState().picking;
      const clip = picking && project.getState().clips[picking.clipId];
      if (!picking?.maskId || !clip) return;
      // The timeline's earlier end is the file's later end of a reversed clip.
      const toFileStart = (side === "back") !== speedOf(clip).reversed;
      const range =
        side === "both"
          ? {}
          : toFileStart
            ? { from: clip.sourceIn }
            : { to: clip.sourceIn + sourceSpan(clip) };
      void bus
        .run(trackAutoMask, { clipId: picking.clipId, maskId: picking.maskId, ...range })
        .then((result) => {
          fail(result);
          if (result.ok) ui.setState({ picking: null, follow: true });
        });
    },
  };
}
