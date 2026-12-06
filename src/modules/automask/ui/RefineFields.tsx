import { useEffect, useRef } from "react";
import { notify, useKernel, useModule } from "@/core";
import { mediaRef } from "@/modules/media";
import { previewRef } from "@/modules/preview";
import { projectRef, type AutoRefine, type Clip, type MaskId } from "@/modules/project";
import { SliderField } from "@/ui";
import { setAutoOptions } from "../automask.commands";
import { frameSource } from "../automask.frame";
import { automaskRef } from "../automask.ref";
import type { AutoShape } from "../automask.types";

/** Quiet time after the last slider move before the model is asked (Edge detail takes ~200 ms). */
const DEBOUNCE_MS = 120;

const FIELDS: { key: keyof AutoRefine; label: string }[] = [
  { key: "consistency", label: "Consistency" },
  { key: "cleanup", label: "Clean up" },
  { key: "edge", label: "Edge detail" },
];

/**
 * The three Refine sliders. A drag previews the frame under the playhead refined with the values
 * so far (a small picture below, written straight to the DOM; a newer move drops an older answer);
 * release sends one `automask.setOptions`, which remakes the matte without tracking.
 */
export function RefineFields({
  clip,
  maskId,
  shape,
}: {
  clip: Clip;
  maskId: MaskId;
  shape: AutoShape;
}) {
  const { bus } = useKernel();
  const { service } = useModule(automaskRef);
  const media = useModule(mediaRef);
  const project = useModule(projectRef).store;
  const { playback } = useModule(previewRef);
  const image = useRef<HTMLImageElement>(null);
  const timer = useRef<number>(0);
  const run = useRef(0);

  const hide = () => {
    window.clearTimeout(timer.current);
    run.current++;
    if (image.current) image.current.hidden = true;
  };
  useEffect(() => hide, []);

  const preview = (key: keyof AutoRefine, value: number) => {
    window.clearTimeout(timer.current);
    const mine = ++run.current;
    timer.current = window.setTimeout(() => {
      const source = frameSource(
        service,
        media,
        project.getState(),
        clip,
        shape,
        playback.getTime(),
        { ...shape.refine, [key]: value },
      );
      if (!source) return;
      source
        .load()
        .then(({ mask }) => {
          if (mine !== run.current || !image.current) return;
          image.current.src = `data:image/png;base64,${mask.png}`;
          image.current.hidden = false;
        })
        .catch(() => undefined); // a preview that fails shows nothing; the commit still works
    }, DEBOUNCE_MS);
  };

  const commit = (key: keyof AutoRefine, value: number) => {
    hide();
    void bus
      .run(setAutoOptions, { clipId: clip.id, maskId, refine: { [key]: value } })
      .then((result) => {
        if (!result.ok) notify("error", result.error.message);
      });
  };

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="font-hand text-base font-bold">Refine</div>
      {FIELDS.map(({ key, label }) => (
        <SliderField
          key={key}
          label={label}
          value={shape.refine[key]}
          min={0}
          max={100}
          step={1}
          onInput={(value) => preview(key, Math.round(value))}
          onCommit={(value) => commit(key, Math.round(value))}
        />
      ))}
      <img
        ref={image}
        alt="Refined frame preview"
        hidden
        className="h-24 w-fit max-w-full self-start rounded-xs bg-black object-contain"
      />
    </div>
  );
}
