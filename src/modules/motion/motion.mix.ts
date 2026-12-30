/** What redraws a clip for its motion: the mixes of its presets and the blur added to them, for `clipMixes`. */
import { clamp01, microsToSeconds } from "@/core";
import type { ClipMix, ClipMixFrame } from "@/modules/preview";
import { motionPlaying, type MotionPlaying } from "@/modules/project";
import { blurRoom, drawBlurred } from "./logic/blur";
import { motionConfig } from "./motion.config";
import type { Block, MotionPresets } from "./motion.types";

type Edge = NonNullable<MotionPlaying["edge"]>;

/** An In or Out: 0 gone, 1 there. */
const edgeFrame = ({ away, passed }: Edge) => ({
  from: "nothing" as const,
  progress: clamp01(1 - away),
  elapsed: microsToSeconds(passed),
});

const addedBlur: ClipMixFrame["mix"] = (ctx, _, clip, progress, { most }, env) =>
  drawBlurred(ctx, clip, Number(most) * (1 - progress), Number(most), env);

/**
 * The clip's Loop, then its In or Out, then the blur added to that one: what it does while it is there is part
 * of what comes in. The noise of a preset is the same on every clip, since a cut piece has another id.
 */
export function createClipMixes(find: MotionPresets["find"]): ClipMix[] {
  const drawnBy = ({ preset: id, options }: Block) => {
    const preset = find(id);
    if (!preset?.mix) return undefined;
    return {
      mix: preset.mix,
      props: options,
      seed: id,
      reach: preset.reach?.(options) ?? 0,
    };
  };
  return [
    {
      id: "motion.loop",
      at(clip, time, project) {
        const loop = clip.motion?.loop && motionPlaying(project, clip, time)?.loop;
        const drawn = loop && drawnBy(loop.block);
        if (!drawn) return undefined;
        const { block, share } = loop;
        // Counted from its turn, which a cut keeps, and not from the clip.
        const elapsed = microsToSeconds(share * block.duration);
        return { ...drawn, from: "clip", progress: share, elapsed };
      },
    },
    {
      id: "motion.edge",
      at(clip, time, project) {
        const edge = clip.motion && motionPlaying(project, clip, time)?.edge;
        if (!edge || edge.away <= 0) return undefined;
        const drawn = drawnBy(edge.block);
        return drawn && { ...drawn, ...edgeFrame(edge) };
      },
    },
    {
      id: "motion.blur",
      at(clip, time, project) {
        const edge = clip.motion && motionPlaying(project, clip, time)?.edge;
        const blur = edge?.block.blur;
        if (!edge || !blur || edge.away <= 0) return undefined;
        const most = blur * motionConfig.add.blur.spread;
        const reach = blurRoom(most);
        return { mix: addedBlur, props: { most }, seed: "", reach, ...edgeFrame(edge) };
      },
    },
  ];
}
