/** What redraws a clip for its motion: the mixes of its presets and the blur added to them, for `clipMixes`. */
import { clamp01, microsToSeconds } from "@/core";
import type { MixClip } from "@/modules/junction";
import type { ClipMix, ClipMixFrame } from "@/modules/preview";
import { motionPlaying, motionSpans, type Clip } from "@/modules/project";
import { blurRoom, drawBlurred } from "./logic/blur";
import { reached } from "./logic/reached";
import { motionConfig } from "./motion.config";
import type { Block, MotionPresets, PlayingEdge } from "./motion.types";

/** An In or Out: 0 gone, 1 there. */
const edgeFrame = ({ away, passed }: PlayingEdge) => ({
  from: "nothing" as const,
  progress: clamp01(1 - away),
  elapsed: microsToSeconds(passed),
});

/** How much of the added blur shows: by the furthest its curve has got, so a swing doesn't bring it back. */
function blurLeft(clip: Clip, { block, passed }: PlayingEdge): number {
  const part = block === clip.motion?.in ? "in" : "out";
  const { from, to } = motionSpans(clip)[part]!;
  const done = reached(block.ease, to > from ? passed / (to - from) : 1);
  return part === "in" ? 1 - done : done;
}

const addedBlur: ClipMixFrame["mix"] = (ctx, _, clip, progress, { most }, env) =>
  drawBlurred(ctx, clip, Number(most) * (1 - progress), env);

/**
 * The clip's Loop, then its In or Out, then the blur added to that one: what it does while it is there is part of
 * what comes in, and a Loop Glitch, which darkens what is see-through, never gets the soft edge of a mask. The
 * noise of a preset is the same on every clip, since a cut piece has another id.
 */
export function createClipMixes(find: MotionPresets["find"]): ClipMix[] {
  const drawnBy = ({ preset: id, options }: Block) => {
    const preset = find(id);
    if (!preset?.mix) return undefined;
    const { mix, reach } = preset;
    return {
      mix,
      props: options,
      seed: id,
      reach: reach && ((clip: MixClip) => reach(options, clip)),
    };
  };
  return [
    {
      id: "motion.loop",
      at(clip, time, project) {
        const loop = clip.motion?.loop && motionPlaying(project, clip, time)?.loop;
        if (!loop || find(loop.block.preset)?.idle?.(loop.share)) return undefined;
        const drawn = drawnBy(loop.block);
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
        const left = edge && blur ? blurLeft(clip, edge) : 0;
        if (!edge || !blur || left <= 0) return undefined;
        const most = blur * motionConfig.add.blur.spread;
        const reach = (own: MixClip) => blurRoom(most, own);
        return {
          mix: addedBlur,
          props: { most },
          seed: "",
          reach,
          ...edgeFrame({ ...edge, away: left }),
        };
      },
    },
  ];
}
