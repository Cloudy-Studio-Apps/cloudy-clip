import { notify } from "@/core";
import { writeKeySpan } from "@/modules/keyframe";
import { KEY_PATHS } from "@/modules/project";
import { thinLevels } from "../../logic/automation";
import { strokeLevels } from "../../logic/trackline";
import type { StrokePoint, StrokeTarget } from "../../sound.line.types";

/**
 * Sends a stroke of Draw volume as one `keyframe.writeSpan`, thinned to within 0.5 dB: on the lane's
 * line when it's in front, else on the volume of the clip the stroke starts over (nothing when it
 * starts over none), kept inside that clip.
 */
export function sendStroke(points: readonly StrokePoint[], target: StrokeTarget): void {
  const { inFront } = target;
  const first = points[0];
  if (!first) return;
  const run = inFront ? onLine(points, target) : onClip(points, first, target);
  void run?.then((result) => {
    if (!result.ok) notify("error", result.error.message);
  });
}

/** The stroke on the track's line. */
function onLine(points: readonly StrokePoint[], { bus, line, box, pxPerSecond }: StrokeTarget) {
  const levels = thinLevels(strokeLevels(points, box, 0, pxPerSecond, 0, Number.MAX_SAFE_INTEGER));
  const from = levels[0]?.at;
  const to = levels[levels.length - 1]?.at;
  if (from === undefined || to === undefined || to <= from) return null;
  return bus.run(writeKeySpan, { ...line, spans: [{ from, to, points: levels }] });
}

/** The stroke on the line of the clip it starts over, kept inside it. */
function onClip(points: readonly StrokePoint[], first: StrokePoint, target: StrokeTarget) {
  const { bus, state, line, box, content, pxPerSecond } = target;
  const time = strokeLevels([first], box, 0, pxPerSecond, 0, Number.MAX_SAFE_INTEGER)[0]!.at;
  const clip = Object.values(state.clips).find(
    (c) => c.trackId === line.ownerId && c.start <= time && time < c.start + c.duration,
  );
  const area = clip
    ? content.querySelector<HTMLElement>(`[data-clipline-area="${CSS.escape(clip.id)}"]`)
    : null;
  if (!clip || !area) return null;
  const end = clip.start + clip.duration;
  const levels = thinLevels(
    strokeLevels(points, area.getBoundingClientRect(), clip.start, pxPerSecond, clip.start, end),
  );
  const from = levels[0]?.at;
  const to = levels[levels.length - 1]?.at;
  if (from === undefined || to === undefined || to <= from) return null;
  return bus.run(writeKeySpan, {
    ownerId: clip.id,
    path: KEY_PATHS.volume,
    spans: [{ from, to, points: levels }],
  });
}
