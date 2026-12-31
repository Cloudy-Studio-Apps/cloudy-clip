/** The pass that puts a flat picture on the screen as a card in space. */
import { previewConfig } from "../preview.config";
import type { CardPassOptions, GpuPass } from "./gpu.types";

const { taps } = previewConfig.card;

// The three rows take a pixel of the output (y up) to the picture's uv. How far uv goes in one pixel comes from
// them too, not from dFdx: that is undefined beside the pixels past the card's horizon, which return early.
// - Edges: how much of the pixel is between the picture's two sides, on each axis.
// - Samples: spread over what the pixel covers but for the one texel linear sampling already does, so a card
//   seen at its own size stays as sharp as it is flat. No two share a row or a column of the pixel: a card
//   turned far, squeezed along one axis only, gets all of them along it.
// - Color: the input is premultiplied, so linear sampling and the sum weight it by alpha. The output isn't.
const CARD = `
uniform vec3 u_x;
uniform vec3 u_y;
uniform vec3 u_w;
const int TAPS = ${taps};
void main() {
  o = vec4(0.0);
  vec3 at = vec3(gl_FragCoord.xy, 1.0);
  float w = dot(u_w, at);
  if (w <= 0.0) return;
  vec2 uv = vec2(dot(u_x, at), dot(u_y, at)) / w;
  vec2 right = (vec2(u_x.x, u_y.x) - uv * u_w.x) / w;
  vec2 up = (vec2(u_x.y, u_y.y) - uv * u_w.y) / w;
  vec2 pixel = vec2(length(vec2(right.x, up.x)), length(vec2(right.y, up.y)));
  vec2 inside = clamp(uv / pixel + 0.5, 0.0, 1.0) + clamp((1.0 - uv) / pixel + 0.5, 0.0, 1.0) - 1.0;
  float cover = inside.x * inside.y;
  if (cover <= 0.0) return;
  vec2 size = vec2(textureSize(u_in0, 0));
  right *= 1.0 - 1.0 / max(length(right * size), 1.0);
  up *= 1.0 - 1.0 / max(length(up * size), 1.0);
  float n = float(TAPS);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < TAPS; i++) {
    for (int j = 0; j < TAPS; j++) {
      vec2 cell = vec2(float(i), float(j));
      vec2 d = (cell + (cell.yx + 0.5) / n) / n - 0.5;
      sum += textureLod(u_in0, uv + right * d.x + up * d.y, 0.0);
    }
  }
  if (sum.a <= 0.0) return;
  o = vec4(sum.rgb / sum.a, cover * sum.a / (n * n));
}`;

/**
 * Draws a picture as the card `toFlat` (of a `SpacePlace`) says, in a `premultiplied` run. `surface` is the part of the flat frame the
 * picture covers, in output px; `bounds` the part of the canvas the run covers, in canvas px.
 */
export function cardPass({ toFlat, surface, bounds, kx, ky }: CardPassOptions): GpuPass {
  /** A row that reads a point of the frame, reading a pixel of the run instead. */
  const fromPixel = (row: 0 | 3 | 6) => {
    const [a, b, c] = [toFlat[row] / kx, toFlat[(row + 1) as 1] / ky, toFlat[(row + 2) as 2]];
    return [a, -b, a * bounds.x + b * (bounds.y + bounds.height) + c];
  };
  const [x, y, w] = [fromPixel(0), fromPixel(3), fromPixel(6)];
  const bottom = surface.y + surface.height;
  return {
    key: "preview.card",
    fragment: CARD,
    inputs: [-1],
    uniforms: {
      u_x: x.map((value, i) => (value - surface.x * w[i]!) / surface.width),
      u_y: y.map((value, i) => (bottom * w[i]! - value) / surface.height),
      u_w: w,
    },
  };
}
