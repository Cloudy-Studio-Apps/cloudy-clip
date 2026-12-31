/** Pictures that stay on the graphics card while they are drawn in every frame. */
import { previewConfig } from "../preview.config";
import { createTexture, uploadSource } from "./gpu.textures";
import type { GpuPictures, HeldPicture } from "./gpu.types";

/**
 * Holds pictures within `previewConfig.gpu`'s count and pixels. When it is full, a new one isn't held, rather than
 * pushing out one of the same frame: with the last used let go, a frame of too many would upload all of them each time.
 */
export function createPictures(gl: WebGL2RenderingContext): GpuPictures {
  const { pictures: most, picturePixels } = previewConfig.gpu;
  const held = new Map<string, HeldPicture>();
  let total = 0;

  function drop(key: string, { texture, pixels }: HeldPicture): void {
    gl.deleteTexture(texture);
    total -= pixels;
    held.delete(key);
  }

  return {
    texture({ key: name, version, width, height, picture }, premultiplied, spare) {
      const key = `${name}/${premultiplied ? "premultiplied" : "straight"}`;
      const known = held.get(key);
      if (known && known.version === version) {
        known.used = true;
        return known.texture;
      }
      const { source, final } = picture();
      const pixels = width * height;
      const fits =
        total - (known?.pixels ?? 0) + pixels <= picturePixels && (known || held.size < most);
      if (!final || !fits) {
        if (known) drop(key, known);
        const texture = spare();
        uploadSource(gl, texture, source, premultiplied);
        return texture;
      }
      const item: HeldPicture = {
        texture: known?.texture ?? createTexture(gl),
        version: undefined,
        pixels,
        used: true,
      };
      total += pixels - (known?.pixels ?? 0);
      held.set(key, item);
      uploadSource(gl, item.texture, source, premultiplied);
      item.version = version;
      return item.texture;
    },
    sweep() {
      for (const [key, item] of held) {
        if (!item.used) drop(key, item);
        item.used = false;
      }
    },
    dispose() {
      for (const [key, item] of held) drop(key, item);
    },
  };
}
