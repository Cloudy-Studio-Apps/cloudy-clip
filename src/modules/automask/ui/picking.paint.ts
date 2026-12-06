import { frameMapping } from "@/modules/mask";
import { IDENTITY_TRANSFORM, clipPlacement } from "@/modules/project";
import { fromSourcePoint } from "../logic/picture";
import type { PaintInput } from "./picking.types";

/** How much of the picture the mask's tint covers in the Overlay view. */
const TINT = 0.45;
/** The checkerboard's squares, in output px. */
const SQUARE = 16;

type Picture = CanvasImageSource & { width: number; height: number };

const hexRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext("2d", { willReadFrequently: true })! };
}

/**
 * The mask picture as an image whose alpha says where the object is (`fill`: the mask's gray
 * times `strength`) or where its edge is (`edge`: the object's pixels next to one that isn't).
 */
function alphaImage(mask: Picture, rgb: number[], how: "fill" | "edge", strength: number) {
  const { width: w, height: h } = mask;
  const { canvas, ctx } = surface(w, h);
  ctx.drawImage(mask, 0, 0);
  const image = ctx.getImageData(0, 0, w, h);
  const gray = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++) gray[i] = image.data[i * 4]!;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && gray[y * w + x]! > 127;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const inside = on(x, y) && on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1);
      const alpha = how === "fill" ? gray[i]! * strength : on(x, y) && !inside ? 255 : 0;
      image.data.set([rgb[0]!, rgb[1]!, rgb[2]!, alpha], i * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Draws `image` over the picture's fitted rectangle, through the clip's mapping into the frame. */
function placed(
  ctx: CanvasRenderingContext2D,
  input: PaintInput,
  k: number,
  image: CanvasImageSource,
) {
  const { format, layer } = input;
  const m = frameMapping(format, layer.source, layer.transform);
  const fitted = clipPlacement(format, layer.source, IDENTITY_TRANSFORM);
  ctx.save();
  ctx.translate(k * (format.width / 2 + m.cx), k * (format.height / 2 + m.cy));
  ctx.rotate((m.rotation * Math.PI) / 180);
  ctx.scale(k * m.sx, k * m.sy);
  ctx.drawImage(image, -fitted.width / 2, -fitted.height / 2, fitted.width, fitted.height);
  ctx.restore();
}

function checkerboard(width: number, height: number, size: number) {
  const { canvas, ctx } = surface(width, height);
  ctx.fillStyle = "#2a2e33";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#353a40";
  for (let y = 0; y * size < height; y++) {
    for (let x = y % 2; x * size < width; x += 2) ctx.fillRect(x * size, y * size, size, size);
  }
  return { canvas, ctx };
}

/** The frame's clicks: a green + or a red - on each, and the box dashed. */
function marks(ctx: CanvasRenderingContext2D, input: PaintInput, k: number) {
  const { prompt, format, layer } = input;
  if (!prompt) return;
  const r = (format.width / 960) * 9 * k;
  ctx.lineWidth = r / 3.6;
  ctx.strokeStyle = "#14171b";
  if (prompt.box) {
    const { x, y, width, height } = prompt.box;
    const corners = [
      fromSourcePoint(format, layer, { x, y }),
      fromSourcePoint(format, layer, { x: x + width, y }),
      fromSourcePoint(format, layer, { x, y: y + height }),
      fromSourcePoint(format, layer, { x: x + width, y: y + height }),
    ];
    const xs = corners.map((c) => c.x * k);
    const ys = corners.map((c) => c.y * k);
    ctx.save();
    ctx.strokeStyle = "#fff";
    ctx.setLineDash([r * 0.7, r * 0.55]);
    ctx.strokeRect(
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    );
    ctx.restore();
  }
  for (const point of prompt.points) {
    const at = fromSourcePoint(format, layer, point);
    const [x, y] = [at.x * k, at.y * k];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = point.include ? "#7bd389" : "#ff5f52";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r * 0.45, y);
    ctx.lineTo(x + r * 0.45, y);
    if (point.include) {
      ctx.moveTo(x, y - r * 0.45);
      ctx.lineTo(x, y + r * 0.45);
    }
    ctx.stroke();
  }
}

/**
 * Draws the picking view of one frame onto `canvas` (sized to the output frame at some scale),
 * over `base` when given (a capture) or over nothing (the live preview shows through). Overlay
 * tints the object in the mask's color and Outline draws its edge; Matte is white on black;
 * Cut-out puts a checkerboard where the object isn't, so the picture shows only inside it. DOM and
 * offscreen canvases only: never part of the preview's own picture.
 */
export function paintPicking(
  canvas: HTMLCanvasElement,
  input: PaintInput,
  base?: CanvasImageSource,
) {
  const ctx = canvas.getContext("2d")!;
  const k = canvas.width / input.format.width;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (base) ctx.drawImage(base, 0, 0, canvas.width, canvas.height);
  const mask = input.mask as Picture | null;
  const rgb = hexRgb(input.color);
  if (mask) {
    if (input.view === "overlay") placed(ctx, input, k, alphaImage(mask, rgb, "fill", TINT));
    else if (input.view === "outline") placed(ctx, input, k, alphaImage(mask, rgb, "edge", 1));
    else if (input.view === "matte") {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      placed(ctx, input, k, alphaImage(mask, [255, 255, 255], "fill", 1));
    } else {
      const board = checkerboard(canvas.width, canvas.height, SQUARE * k);
      board.ctx.globalCompositeOperation = "destination-out";
      placed(board.ctx, input, k, alphaImage(mask, [0, 0, 0], "fill", 1));
      ctx.drawImage(board.canvas, 0, 0);
    }
  }
  marks(ctx, input, k);
}

/** The gray picture of a mask as the native side sends it (a base64 PNG). */
export async function decodeMask(png: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  return image;
}
