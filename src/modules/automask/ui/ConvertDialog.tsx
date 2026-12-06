import { useEffect, useMemo, useState } from "react";
import { Spline } from "lucide-react";
import { formatTimecode, notify, useKernel, useModule } from "@/core";
import { mediaRef } from "@/modules/media";
import { previewRef } from "@/modules/preview";
import {
  clipPlacement,
  formatOf,
  IDENTITY_TRANSFORM,
  projectRef,
  sourceSpan,
  sourceTimeAt,
  type Clip,
  type ClipMask,
} from "@/modules/project";
import { Button, Dialog, SliderField } from "@/ui";
import { toPath } from "../automask.path.commands";
import { automaskRef } from "../automask.ref";
import type { MadeMatte, Outline } from "../automask.types";
import { pathData } from "../logic/fit";
import { pathFrames } from "../logic/outline";
import { thinKeys } from "../logic/thin";
import { contentOfSource, timelineTime } from "../logic/time";

/**
 * Convert to path: Points and Smoothness, the outline at the playhead drawn over the picture's
 * frame, how many keys that makes and what is left out. The labels follow a drag; the preview and
 * the estimate are made on release.
 */
export function ConvertDialog({
  clip,
  mask,
  matte,
  onClose,
}: {
  clip: Clip;
  mask: ClipMask;
  matte: MadeMatte;
  onClose(): void;
}) {
  const { bus } = useKernel();
  const { service } = useModule(automaskRef);
  const project = useModule(projectRef).store;
  const media = useModule(mediaRef);
  const { playback } = useModule(previewRef);
  const [outlines, setOutlines] = useState<Outline[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [points, setPoints] = useState(24);
  const [smoothness, setSmoothness] = useState(1.5);
  const [working, setWorking] = useState(false);
  const mediaId = clip.mediaId;

  useEffect(() => {
    if (!mediaId) return;
    let current = true;
    service
      .outlines(mediaId, matte.name, matte.from, matte.to)
      .then((found) => current && setOutlines(found))
      .catch((error: unknown) => current && setFailed(String(error)));
    return () => {
      current = false;
      service.forgetOutlines();
    };
  }, [service, mediaId, matte]);

  const picture = mediaId ? media.pictureMeta(mediaId) : undefined;
  const view = useMemo(() => {
    if (!outlines || !picture) return null;
    const fitted = clipPlacement(formatOf(project.getState(), clip), picture, IDENTITY_TRANSFORM);
    const lo = clip.sourceIn;
    const hi = lo + sourceSpan(clip);
    const frames = thinKeys(
      pathFrames(
        matte.still ? outlines.slice(0, 1) : outlines.filter((o) => o.atUs >= lo && o.atUs <= hi),
        points,
        fitted,
        (source) => contentOfSource(clip, source),
      ),
      smoothness,
    );
    const at = contentOfSource(clip, sourceTimeAt(clip, playback.getTime()));
    const near = frames.reduce<(typeof frames)[number] | undefined>(
      (best, f) => (!best || Math.abs(f.at - at) < Math.abs(best.at - at) ? f : best),
      undefined,
    );
    const dropped = outlines.filter((o) => o.pieces > 1 || o.holes > 0).length;
    return { fitted, keys: frames.length, shape: near && pathData(near.points), dropped };
  }, [outlines, picture, clip, matte, project, playback, points, smoothness]);

  const [from, to] = [timelineTime(clip, matte.from), timelineTime(clip, matte.to)].sort(
    (a, b) => a - b,
  );
  const convert = async () => {
    setWorking(true);
    const result = await bus.run(toPath, { clipId: clip.id, maskId: mask.id, points, smoothness });
    setWorking(false);
    if (result.ok) onClose();
    else notify("error", result.error.message);
  };

  return (
    <Dialog
      title={`Convert ${mask.name} to a path`}
      size="wide"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!view || working} onClick={() => void convert()}>
            <Spline /> Convert
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-[1fr_260px] gap-3.5">
        <div className="grid aspect-video place-items-center rounded-xs bg-surface-sunken text-muted-foreground">
          {view?.shape ? (
            <svg
              viewBox={`${-view.fitted.width / 2} ${-view.fitted.height / 2} ${view.fitted.width} ${view.fitted.height}`}
              className="size-full"
            >
              <path
                d={view.shape}
                className="fill-primary/25 stroke-primary"
                strokeWidth={2.5}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          ) : (
            <span className="text-base">{failed ?? (view ? "No object here." : "Reading…")}</span>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <SliderField
            label="Points"
            value={points}
            min={8}
            max={64}
            step={1}
            resetTo={24}
            onInput={() => undefined}
            onCommit={setPoints}
          />
          <p className="text-sm text-muted-foreground">
            More points follow the edge closer; fewer are easier to fix by hand.
          </p>
          <SliderField
            label="Smoothness"
            value={smoothness}
            min={0.5}
            max={4}
            step={0.1}
            unit="px"
            resetTo={1.5}
            onInput={() => undefined}
            onCommit={setSmoothness}
          />
          <p className="text-sm text-muted-foreground">
            A key is kept only where the shape moved more than this.
          </p>
          <div className="text-base">
            {matte.still
              ? "A still: the path has no keys."
              : `${view ? `About ${view.keys} keys` : "Counting keys"} over ${formatTimecode(from!)} – ${formatTimecode(to!)}`}
          </div>
          {view && view.dropped > 0 && (
            <div className="rounded-xs border border-warning/50 bg-warning/10 p-2 text-sm">
              A path is one closed shape: only the largest piece is kept. Smaller pieces or holes
              are left out in {view.dropped} frames.
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            Made from the refined mask. Mode, invert, opacity, feather and expansion stay. One undo
            step brings the auto mask back.
          </p>
        </div>
      </div>
    </Dialog>
  );
}
