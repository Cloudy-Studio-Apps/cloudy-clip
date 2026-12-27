import { z } from "zod";
import type { KeyEase } from "../../project.types";
import type { EaseKind } from "./ease.types";
import { WHOLE } from "./plain";

/** Bounce counts time in these: how many the move lasts. The first fall takes one. */
const BOUNCE_BEATS = 2.75;
/** How steeply it falls: the first fall covers the whole move in one beat. */
const BOUNCE_FALL = 7.5625;
/** Its hops: the beat each ends on, the beat of its top and how far along the way the top is. */
const BOUNCE_HOPS = [
  { end: 1, top: 0, height: 0 },
  { end: 2, top: 1.5, height: 0.75 },
  { end: 2.5, top: 2.25, height: 0.9375 },
  { end: 2.75, top: 2.625, height: 0.984375 },
] as const;

function bounce(u: number): number {
  const hop = BOUNCE_HOPS.find(({ end }) => u < end / BOUNCE_BEATS) ?? BOUNCE_HOPS[3];
  const away = u - hop.top / BOUNCE_BEATS;
  return BOUNCE_FALL * away * away + hop.height;
}

/** Elastic counts time in these: its swings halve on each. */
const ELASTIC_BEATS = 10;
/** Beats one swing lasts. */
const ELASTIC_SWING = 3;
/** A quarter of a swing, so it starts from its lowest point. */
const ELASTIC_SHIFT = 0.75;

function elastic(u: number): number {
  if (u === 0 || u === 1) return u;
  const swing = Math.sin(((u * ELASTIC_BEATS - ELASTIC_SHIFT) * (2 * Math.PI)) / ELASTIC_SWING);
  return 2 ** (-ELASTIC_BEATS * u) * swing + 1;
}

export const named: EaseKind<Extract<KeyEase, { kind: "named" }>> = {
  ...WHOLE,
  uncuttable: true,
  schema: z.object({ kind: z.literal("named"), name: z.enum(["bounce", "elastic"]) }),
  params: {},
  progress: ({ name }, u) => (name === "bounce" ? bounce(u) : elastic(u)),
};
