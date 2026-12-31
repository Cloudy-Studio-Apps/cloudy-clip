import { useEffect, useMemo, useState } from "react";
import { MICROS_PER_SECOND, useModule, type Micros } from "@/core";
import { canvasTextMeasure, elementRef } from "@/modules/element";
import { fontsRef, type FontRequest } from "@/modules/fonts";
import { motionConfig } from "@/modules/motion";
import { useOpenFormat, type Clip } from "@/modules/project";
import { textLayout, textRef, type TextProps, type TextWhen } from "@/modules/text";
import { usePreviewTile, type PreviewDraw } from "@/ui";
import { kineticConfig } from "../kinetic.config";
import type { TextAnimationPreset } from "../kinetic.types";
import { animationFrom } from "../logic/make";

const { words, clip: sample, still, hold, fill, times } = kineticConfig.tile;
const rest = hold * MICROS_PER_SECOND;

/** A start or an end rests before and after it plays. */
const edge = (played: number, duration: Micros) =>
  Math.min(duration, Math.max(0, (played % (duration + 2 * rest)) - rest));

/** The time of its animation a tile shows, `played` µs after it started. */
const CLOCKS: Record<TextWhen, (played: number, duration: Micros) => number> = {
  start: edge,
  end: edge,
  loop: (played, duration) => played % duration,
};

/** A preset on a preview tile, drawn by the text module in the clip's style: still until hovered or focused. */
export function useAnimationTile(preset: TextAnimationPreset, when: TextWhen, clip: Clip) {
  const { draw } = useModule(textRef);
  const elements = useModule(elementRef);
  const fonts = useModule(fontsRef);
  const format = useOpenFormat();
  // A face that arrives draws the tile again.
  const [faces, setFaces] = useState(0);
  useEffect(() => fonts.onLoaded(() => setFaces((n) => n + 1)), [fonts]);

  const paint = useMemo<PreviewDraw>(() => {
    const measure = canvasTextMeasure(document.createElement("canvas").getContext("2d"));
    const animation = animationFrom(preset, when, preset.id, { text: words, duration: sample });
    const own = elements.resolve(clip, format) as unknown as TextProps;
    const props: TextProps = { ...own, text: words, animations: [animation] };
    const { box } = textLayout(words, props, measure);
    const { width, height } = motionConfig.tile;
    const scale = fill * Math.min(width / box.width, height / box.height);
    const placement = {
      cx: width / 2 / scale,
      cy: height / 2 / scale,
      width: box.width,
      height: box.height,
      rotation: 0,
      flipX: false,
      flipY: false,
    };
    const { duration } = animation;
    return (ctx, progress, elapsed) => {
      const time =
        progress < 0 ? still * duration : CLOCKS[when](elapsed * MICROS_PER_SECOND, duration);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      draw(ctx, props, {
        format,
        placement,
        time: Math.round(time),
        duration,
        kx: scale,
        ky: scale,
        measure,
        ensureFont: (request) => fonts.ensure(request as FontRequest),
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `faces`: another face is there to draw with
  }, [clip, draw, elements, faces, fonts, format, preset, when]);

  return usePreviewTile(paint, times);
}
