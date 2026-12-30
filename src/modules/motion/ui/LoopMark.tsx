import { useId } from "react";
import { useModule, type Micros } from "@/core";
import type { LoopBlock } from "@/modules/project";
import { markText, waveOf } from "../logic/marks";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";

const { height, bottom, least } = motionConfig.marks.wave;
const middle = height / 2;

/**
 * How a clip keeps moving, as a thin wave along its bottom: one swing for each turn, flat while it rests,
 * before the first and after the last. One turn is drawn, as a pattern, however many there are.
 */
export function LoopMark({
  loop,
  length,
  pxPerSecond,
}: {
  loop: LoopBlock;
  /** How long the clip is. */
  length: Micros;
  pxPerSecond: number;
}) {
  const id = useId();
  const text = markText(useModule(motionRef), "loop", loop);
  const { from, to, period, turn } = waveOf(loop, length, pxPerSecond);
  // Each half of a swing is a parabola as high as the stroke lets it.
  const swing = `M0 ${middle}q${turn / 4} ${2 - height} ${turn / 2} 0t${turn / 2} 0H${period}`;
  return (
    <svg
      role="img"
      aria-label={text}
      className="pointer-events-auto absolute inset-x-0 w-full stroke-clip-foreground"
      style={{ height, bottom }}
    >
      <title>{text}</title>
      <pattern id={id} patternUnits="userSpaceOnUse" x={from} width={period} height={height}>
        <path d={swing} fill="none" />
      </pattern>
      <rect
        x={from}
        width={Math.max(0, to - from)}
        height={height}
        stroke="none"
        className="fill-clip-foreground/40"
        style={period < least ? undefined : { fill: `url(#${CSS.escape(id)})` }}
      />
      <path d={`M0 ${middle}H${Math.max(0, from)}M${to} ${middle}h1e6`} className="opacity-50" />
    </svg>
  );
}
