import { z } from "zod";
import type { KeyEase } from "../../project.types";
import { bezierEase } from "./bezier";
import type { EaseKind, EasePoint } from "./ease.types";
import { WHOLE } from "./plain";
import { projectConfig } from "../../project.config";

const { bounce: hopping, elastic: swinging, evenHandles, points: kept } = projectConfig.ease;
const third = evenHandles.out.x;

function bounce(u: number): number {
  const { beats, fall, hops } = hopping;
  const hop = hops.find(({ end }) => u < end / beats) ?? hops.at(-1)!;
  const away = u - hop.top / beats;
  return fall * away * away + hop.height;
}

/** The halves of a hop, away from its top and up to it: parabolas, which a cubic holds exactly. */
const FALLING = bezierEase(third, 0, 1 - third, third);
const RISING = bezierEase(third, 1 - third, 1 - third, 1);

/** Each hop's top, and the touch between two hops. The first top is where the move starts. */
const bouncePoints = (): EasePoint[] =>
  hopping.hops.flatMap(({ top, height }, i) => {
    const touch = hopping.hops[i - 1]?.end;
    const highest = { u: top / hopping.beats, p: height, ease: FALLING };
    return touch === undefined
      ? [highest]
      : [{ u: touch / hopping.beats, p: 1, ease: RISING }, highest];
  });

function elastic(u: number): number {
  if (u === 0 || u === 1) return u;
  const { beats, swing, shift } = swinging;
  const swung = Math.sin(((u * beats - shift) * (2 * Math.PI)) / swing);
  return 2 ** (-beats * u) * swung + 1;
}

/** From standing still at a turn to standing still at the next one. */
const LEVEL = bezierEase(third, 0, 1 - third, 1);

/** Where it turns, half a swing apart, while the swings are wide enough to see. */
function elasticPoints(): EasePoint[] {
  const { beats, swing, shift } = swinging;
  const turn = (2 * Math.PI) / swing;
  // It turns where the swing's own slope makes up for how fast the swings halve.
  const first = shift + Math.atan(turn / Math.LN2) / turn;
  const turns: EasePoint[] = [];
  for (let u = first / beats; u < 1; u += swing / 2 / beats) {
    const p = elastic(u);
    if (Math.abs(p - 1) < kept.least) break;
    turns.push({ u, p, ease: LEVEL });
  }
  const [next] = turns;
  if (!next) return [];
  // How fast it starts, as the height of a handle a third of the way to the first turn.
  const speed = beats * (Math.LN2 * Math.sin(turn * shift) + turn * Math.cos(turn * shift));
  const start = bezierEase(third, (speed * next.u * third) / next.p, 1 - third, 1);
  return [{ u: 0, p: 0, ease: start }, ...turns];
}

export const named: EaseKind<Extract<KeyEase, { kind: "named" }>> = {
  ...WHOLE,
  uncuttable: true,
  schema: z.object({ kind: z.literal("named"), name: z.enum(["bounce", "elastic"]) }),
  params: {},
  progress: ({ name }, u) => (name === "bounce" ? bounce(u) : elastic(u)),
  points: ({ name }) => (name === "bounce" ? bouncePoints() : elasticPoints()),
};
