import type { GpuPass } from "./gpu.types";

/** The widest sigma a blur pass takes, in pixels of what it runs on; a larger one runs shrunk. */
export const MAX_BLUR_SIGMA = 16;

// One axis of a Gaussian, out to 3 sigma (48 taps each side at most). Colour is weighted by alpha: the input
// isn't premultiplied, and a clear texel must not darken what is beside it.
const BLUR = `
uniform vec2 u_dir;
uniform float u_sigma;
void main() {
  vec2 texel = u_dir / vec2(textureSize(u_in0, 0));
  float reach = ceil(u_sigma * 3.0);
  vec4 sum = vec4(0.0);
  float weight = 0.0;
  for (int i = -48; i <= 48; i++) {
    float d = float(i);
    if (abs(d) > reach) continue;
    float w = exp(-0.5 * d * d / (u_sigma * u_sigma));
    vec4 c = texture(u_in0, v_uv + texel * d);
    sum += vec4(c.rgb * c.a, c.a) * w;
    weight += w;
  }
  o = vec4(sum.rgb / max(sum.a, 1e-5), sum.a / weight);
}`;

const LUMA = `
uniform float u_invert;
void main() {
  vec4 c = texture(u_in0, v_uv);
  float a = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)) * c.a;
  o = vec4(1.0, 1.0, 1.0, mix(a, 1.0 - a, u_invert));
}`;

/**
 * A separable Gaussian, x then y, each sigma in pixels of the run (at most
 * `MAX_BLUR_SIGMA`); an axis at 0 is left out. At least one sigma must be above 0.
 */
export function blurPasses(sigmaX: number, sigmaY: number): GpuPass[] {
  const passes: GpuPass[] = [];
  const axis = (dir: readonly number[], sigma: number) => {
    if (sigma <= 0) return;
    const input = passes.length - 1;
    passes.push({
      key: "blur",
      fragment: BLUR,
      inputs: [input],
      uniforms: { u_dir: dir, u_sigma: sigma },
    });
  };
  axis([1, 0], sigmaX);
  axis([0, 1], sigmaY);
  return passes;
}

/** A picture's brightness (Rec. 709) times its alpha as the alpha, or one minus that inverted. */
export function lumaAlphaPass(invert: boolean): GpuPass {
  return { key: "mask.luma", fragment: LUMA, inputs: [-1], uniforms: { u_invert: invert ? 1 : 0 } };
}

// A matte's luma is limited range: 16 is transparent, 235 opaque.
const MATTE = `
void main() {
  float luma = dot(texture(u_in0, v_uv).rgb, vec3(0.2126, 0.7152, 0.0722));
  o = vec4(1.0, 1.0, 1.0, clamp((luma - 16.0 / 255.0) / (219.0 / 255.0), 0.0, 1.0));
}`;

const LEVEL = `
uniform float u_low;
uniform float u_high;
void main() {
  float a = texture(u_in0, v_uv).a;
  o = vec4(1.0, 1.0, 1.0, clamp((a - u_low) / (u_high - u_low), 0.0, 1.0));
}`;

/** A matte frame's alpha: its luma with 16..235 remapped to 0..1, clamped. */
export function matteAlphaPass(): GpuPass {
  return { key: "mask.matte", fragment: MATTE, inputs: [-1], uniforms: {} };
}

/**
 * Alpha remapped so `low` is 0 and `high` is 1, clamped: after a blur, a low pair grows the
 * shape and a high one shrinks it.
 */
export function levelPass(low: number, high: number): GpuPass {
  return {
    key: "mask.level",
    fragment: LEVEL,
    inputs: [-1],
    uniforms: { u_low: low, u_high: high },
  };
}
