import { clamp01, deepEqual, lerp, roundTo, type Micros } from "@/core";
import type { EasePresetId, KeyEase, KeyTrack } from "../project.types";
import { bezierEase } from "./ease/bezier";
import type { EaseKind } from "./ease/ease.types";
import { projectConfig } from "../project.config";
import { EASE_KINDS } from "./ease/kinds";

const { amount, decimals, spring, steps } = projectConfig.ease;
/** Where the handle into an eased key sits; rounded, since `presetOf` compares exactly. */
const arrive = roundTo(1 - amount, decimals);

/** The curves the strip offers, in its order. `presetOf` names a curve by looking here. */
export const EASE_PRESETS: readonly { id: EasePresetId; label: string; ease: KeyEase }[] = [
  { id: "linear", label: "Linear", ease: { kind: "linear" } },
  { id: "in", label: "Ease in", ease: bezierEase(amount, 0, 1, 1) },
  { id: "out", label: "Ease out", ease: bezierEase(0, 0, arrive, 1) },
  { id: "ease", label: "Ease", ease: bezierEase(amount, 0, arrive, 1) },
  { id: "snap", label: "Snap", ease: bezierEase(0.16, 1, 0.3, 1) },
  { id: "anticipate", label: "Anticipate", ease: bezierEase(0.36, 0, 0.66, -0.56) },
  { id: "overshoot", label: "Overshoot", ease: bezierEase(0.34, 1.56, 0.64, 1) },
  { id: "bounce", label: "Bounce", ease: { kind: "named", name: "bounce" } },
  { id: "elastic", label: "Elastic", ease: { kind: "named", name: "elastic" } },
  { id: "hold", label: "Hold", ease: { kind: "hold" } },
  { id: "jump", label: "Jump", ease: { kind: "hold", at: 0 } },
  { id: "spring", label: "Spring", ease: { kind: "spring", ...spring } },
  { id: "steps", label: "Steps", ease: { kind: "steps", ...steps } },
];

/** The curve of the preset with this id, or undefined for an id that is none of them. */
export function presetEase(id: string): KeyEase | undefined {
  return EASE_PRESETS.find((preset) => preset.id === id)?.ease;
}

/**
 * The curve to give the first key of a track still without any, from its field's preset. None once it
 * has keys (a new one goes on with their curves), where values jump, and for linear, stored as no curve.
 */
export function firstEase(
  { blend, keys }: KeyTrack,
  preset: EasePresetId = projectConfig.ease.first,
): KeyEase | undefined {
  const none = keys.length > 0 || blend === "step" || preset === "linear";
  return none ? undefined : presetEase(preset);
}

/** The table's entry for a curve, which takes that same curve. */
export function kindOf(ease: KeyEase): EaseKind<KeyEase> {
  return EASE_KINDS[ease.kind] as EaseKind<KeyEase>;
}

/**
 * Where a curve jumps or turns a corner between its ends, as times into a segment `length` long, in
 * order. Rounded up: at that microsecond the value is already past the jump.
 */
export function jumpTimes(ease: KeyEase | undefined, length: Micros): Micros[] {
  const jumps = (ease && kindOf(ease).jumps?.(ease)) ?? [];
  return jumps.map((jump) => Math.ceil(jump * length - projectConfig.keys.jumpSlack));
}

/**
 * The part of the time at which a curve that waits jumps to the next value: 1 at the next key, 0 at
 * once. Undefined for any other curve.
 */
export function cornerOf(ease: KeyEase | undefined): number | undefined {
  return ease && kindOf(ease).corner?.at(ease);
}

/** The same kind of curve with its jump at another part of the time; one without a jump stays. */
export function withCorner(ease: KeyEase, at: number): KeyEase {
  return kindOf(ease).corner?.to(at) ?? ease;
}

/**
 * How far along the way between two keys the value is, for how far along the time is (`u`, 0 to
 * 1). It can pass 1 or dip below 0. No ease means linear, and so does a `value` curve, which only
 * `easeValue` can read.
 */
export function easeProgress(ease: KeyEase | undefined, u: number): number {
  const t = clamp01(u);
  return ease ? kindOf(ease).progress(ease, t) : t;
}

/** The number `u` of the way from `from` to `to`, for every kind, `value` included. */
export function easeValue(ease: KeyEase | undefined, u: number, from: number, to: number): number {
  const kind = ease && kindOf(ease);
  if (kind?.valueAt) return kind.valueAt(ease!, clamp01(u), from, to);
  return lerp(from, to, easeProgress(ease, u));
}

/**
 * The curve of each half when a key is added at `u` (between 0 and 1, both excluded), so the value
 * moves as before. `change` is the segment's on a number track. `named`, `spring` and `steps` can't
 * be cut: both halves take them whole.
 */
export function splitEase(
  ease: KeyEase | undefined,
  u: number,
  change?: number,
): readonly [KeyEase | undefined, KeyEase | undefined] {
  return ease ? kindOf(ease).split(ease, u, change) : [undefined, undefined];
}

/**
 * The curve for a segment that changes by `to` instead of `from`: a tall one keeps its size in the
 * value's units, the difference added evenly over the segment. Any other comes back as it is.
 */
export function refitEase(ease: KeyEase, from: number, to: number): KeyEase {
  return kindOf(ease).refit?.(ease, from, to) ?? ease;
}

/** `refitEase` for values that aren't numbers: a `curve` too tall for another change is linear. */
export function settleEase(ease: KeyEase | undefined): KeyEase | undefined {
  if (ease?.kind !== "curve") return ease;
  const tall = ease.parts.some(({ y1, y2, y }) =>
    [y1, y2, y].some((h) => Math.abs(h) > projectConfig.ease.maxHeight),
  );
  return tall ? { kind: "linear" } : ease;
}

/** The same segment played backwards. `named`, `spring` and `steps` stay as they are. */
export function mirrorEase(ease: KeyEase | undefined): KeyEase | undefined {
  return ease && kindOf(ease).mirror(ease);
}

/**
 * The preset an ease is, comparing numbers exactly; of a kind that is a `family`, the first preset
 * of that kind whatever its numbers (a hold is Hold wherever it jumps, but for Jump itself). Anything else
 * is `"custom"`.
 */
export function presetOf(ease: KeyEase | undefined): EasePresetId | "custom" {
  if (ease === undefined) return "linear";
  const exact = EASE_PRESETS.find((p) => deepEqual(p.ease, ease));
  const family = kindOf(ease).family && EASE_PRESETS.find((p) => p.ease.kind === ease.kind);
  return (exact ?? family)?.id ?? "custom";
}
