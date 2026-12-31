import { luma } from "@/core";
import type { CorrectionValues } from "@/modules/project";
import type { CorrectionParams, PixelAt, Rgb } from "../../tint.types";
import {
  BAND_REACH,
  CHROMA_FULL,
  SKIN_PULL_REACH,
  bandWeights,
  fromYcc,
  logish,
  pullSkin,
  rolloff,
  skinWeight,
  toDisplay,
  toLinear,
  toYcc,
  unlogish,
  whiteBalance,
} from "./basics";
import { applyTone, applyVignette, splitTone, vignetteOf, vignetteWeight } from "./creative";
import { applyCurves } from "./curves.apply";
import { curveStepActive, sampleCurveStep } from "./mix";
import { applyMixer, mixerOf } from "./mixer";
import { applyWarper, sampleWarper, warperActive } from "./warper";
import { logWheels, primaryChannel, primaryWheels, toneWheels, zoneWheels } from "./wheels";

// One correction, in the spec's order: exposure and white balance, wheels (primary, then log and
// zones), contrast and pivot, highlights / shadows / whites / blacks, rolloff, curves and Color mix,
// the warper, saturation / vibrance / hue (with protect skin), skin pull, the RGB mixer, Creative
// (split toning, faded film, vignette). Color mix is folded into the hue curves (`mix.ts`), so it
// runs in the curve step; the warper follows it. A LUT runs after Creative (`logic/cube.ts`, by the
// caller: `evaluatePixel`). The limit then mixes the result over the correction's input (`limit.ts`, by the caller). Every
// step that is at its defaults is skipped (null or 0 in the params). `prepareCorrection` works out once what the shader gets as
// uniforms; `applyCorrection` is the per-pixel math, the CPU reference of `render/correct.glsl.ts`.

/**
 * What a correction's values come to for every pixel. The curve table (curves and Color mix) and the
 * warp table are sampled here when they change anything, unless `table` or `warp` (already sampled
 * from these values) is given.
 */
export function prepareCorrection(
  values: CorrectionValues,
  table?: Float32Array | null,
  warp?: Float32Array | null,
): CorrectionParams {
  const curves = curveStepActive(values);
  const curved = curves.rgb || curves.hue;
  const wb = whiteBalance(values.temperature, values.tint);
  const exposure = 2 ** values.exposure;
  const hue = (values.hue * Math.PI) / 180;
  return {
    linear: [wb[0] * exposure, wb[1] * exposure, wb[2] * exposure],
    ...primaryWheels(values),
    contrast: values.contrast,
    pivot: logish(values.pivot),
    bands: [
      (values.highlights / 100) * BAND_REACH,
      (values.shadows / 100) * BAND_REACH,
      (values.whites / 100) * BAND_REACH,
      (values.blacks / 100) * BAND_REACH,
    ],
    knee: 1 - values.rolloff / 200,
    saturation: values.saturation,
    vibrance: values.vibrance / 100,
    hue: [Math.cos(hue), Math.sin(hue)],
    skin: values.protectSkin ? 1 : 0,
    curveOn: [curves.rgb ? 1 : 0, curves.hue ? 1 : 0],
    curveTable: curved ? (table ?? sampleCurveStep(values)) : null,
    warpTable: warperActive(values.warper) ? (warp ?? sampleWarper(values.warper)) : null,
    log: logWheels(values),
    zones: zoneWheels(values),
    skinPull: (values.skinPull / 100) * SKIN_PULL_REACH,
    mixer: mixerOf(values.mixer),
    split: splitTone(values.creative),
    fade: values.creative.fade / 100,
    vignette: vignetteOf(values.creative),
  };
}

function mapRgb(rgb: Rgb, fn: (x: number, i: 0 | 1 | 2) => number): Rgb {
  return [fn(rgb[0], 0), fn(rgb[1], 1), fn(rgb[2], 2)];
}

/** Saturation, vibrance and hue in Y'CbCr, luma kept, with protect skin. */
function chroma(rgb: Rgb, p: CorrectionParams): Rgb {
  const [y, cb, cr] = toYcc(rgb);
  const length = Math.hypot(cb, cr);
  const skin = p.skin > 0 ? skinWeight(cb, cr, length) : 0;
  const c = Math.min(length / CHROMA_FULL, 1);
  const scale = p.saturation * (1 + p.vibrance * (1 - c) * (1 - c));
  const [cos, sin] = p.hue;
  const k = scale + (1 - scale) * skin;
  const turnedCb = cos * cb - sin * cr;
  const turnedCr = sin * cb + cos * cr;
  // Protect skin: the turn and the scale fade out together toward the skin line.
  const outCb = (cb + (turnedCb - cb) * (1 - skin)) * k;
  const outCr = (cr + (turnedCr - cr) * (1 - skin)) * k;
  return fromYcc(y, outCb, outCr);
}

/** One pixel through a correction worked out by `prepareCorrection`. Opacity is the caller's. */
export function applyCorrection(rgb: Rgb, p: CorrectionParams, at: PixelAt): Rgb {
  let c = mapRgb(rgb, (x, i) => toDisplay(toLinear(x) * p.linear[i]));
  c = mapRgb(c, (x, i) => primaryChannel(x, p.lift[i], p.gammaInv[i], p.gain[i], p.offset[i]));
  if (p.log || p.zones) c = toneWheels(c, p.log, p.zones);
  c = mapRgb(c, (x) => unlogish(p.pivot + (logish(x) - p.pivot) * p.contrast));
  const w = bandWeights(luma(c));
  const shift = p.bands[0] * w[0] + p.bands[1] * w[1] + p.bands[2] * w[2] + p.bands[3] * w[3];
  c = mapRgb(c, (x) => rolloff(x + shift, p.knee));
  if (p.curveTable) c = applyCurves(c, p.curveTable, p.curveOn[0] > 0, p.curveOn[1] > 0);
  if (p.warpTable) c = applyWarper(c, p.warpTable);
  c = chroma(c, p);
  if (p.skinPull > 0) c = pullSkin(c, p.skinPull);
  if (p.mixer) c = applyMixer(c, p.mixer);
  if (p.split || p.fade > 0) c = applyTone(c, p.split, p.fade);
  if (p.vignette) c = applyVignette(c, p.vignette.amount, vignetteWeight(at, p.vignette));
  return c;
}

/** One pixel through a correction's values, in the spec's order. `at` is where it is in the picture. */
export function correctPixel(rgb: Rgb, values: CorrectionValues, at: PixelAt): Rgb {
  return applyCorrection(rgb, prepareCorrection(values), at);
}
