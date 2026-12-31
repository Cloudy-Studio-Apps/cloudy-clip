import { CommandFailure } from "@/core";
import {
  clipTransform,
  formatOf,
  motionAt,
  placedClip,
  sourceSpan,
  sourceTimeAt,
  type AutoPrompt,
  type Clip,
  type ProjectState,
} from "@/modules/project";
import { snapWithin } from "./logic/frames";
import { toSourcePoint } from "./logic/picture";
import type { AutoTarget, BoxInput, PointInput } from "./automask.types";

/** The file's time (on its frame grid) of timeline time `at`; `automask.invalid` outside the clip. */
export function frameAt({ clip, picture, still }: AutoTarget, at: number): number {
  if (at < clip.start || at > clip.start + clip.duration) {
    throw new CommandFailure("automask.invalid", `Time ${at} is outside clip "${clip.id}".`);
  }
  if (still) return 0;
  const hi = Math.min(clip.sourceIn + sourceSpan(clip), picture.duration);
  return snapWithin(sourceTimeAt(clip, at), picture.fps, clip.sourceIn, hi);
}

/** Fails with `automask.off_picture` while the clip's motion hides it. */
export function requireShown(state: ProjectState, clip: Clip, at: number): void {
  if (motionAt(state, clip, at)?.hidden) {
    throw new CommandFailure("automask.off_picture", "The clip's animation hides it at that time.");
  }
}

/**
 * The prompt for clicks and a box given in output px at timeline time `at`: the file's time (on
 * its frame grid) and the clicks as 0..1 of the picture. A clip in space counts as flat, as it is shown while
 * picking and in `automask_look`. Fails with `automask.off_picture` when a
 * click or the whole box misses the picture or the clip's motion hides it then, `automask.invalid`
 * for a time outside the clip or a transform that can't be undone. An empty prompt (no click, no
 * box) is `null`.
 */
export function buildPrompt(
  state: ProjectState,
  target: AutoTarget,
  at: number,
  points: PointInput[],
  box?: BoxInput,
): AutoPrompt | null {
  const { clip, picture } = target;
  const time = frameAt(target, at);
  if (points.length === 0 && !box) return null;
  requireShown(state, clip, at);
  const format = formatOf(state, clip);
  const layer = { source: picture, transform: clipTransform(placedClip(state, clip, at)) };
  const map = (x: number, y: number) => {
    const p = toSourcePoint(format, layer, { x, y });
    if (!p) throw new CommandFailure("automask.invalid", "The clip's transform can't be undone.");
    return p;
  };
  const mapped = points.map(({ x, y, include }) => {
    const p = map(x, y);
    if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) {
      throw new CommandFailure("automask.off_picture", "A click is outside the picture.");
    }
    return { ...p, include };
  });
  const prompt: AutoPrompt = {
    at: time,
    points: mapped,
  };
  if (box) {
    const corners = [
      map(box.x, box.y),
      map(box.x + box.width, box.y),
      map(box.x, box.y + box.height),
      map(box.x + box.width, box.y + box.height),
    ];
    const x0 = Math.max(0, Math.min(...corners.map((c) => c.x)));
    const y0 = Math.max(0, Math.min(...corners.map((c) => c.y)));
    const x1 = Math.min(1, Math.max(...corners.map((c) => c.x)));
    const y1 = Math.min(1, Math.max(...corners.map((c) => c.y)));
    if (x1 <= x0 || y1 <= y0) {
      throw new CommandFailure("automask.off_picture", "The box is outside the picture.");
    }
    prompt.box = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  }
  return prompt;
}
