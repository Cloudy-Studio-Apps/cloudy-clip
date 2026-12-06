import { microsToSeconds, secondsToMicros, type Micros } from "@/core";
import {
  clipPlacement,
  IDENTITY_TRANSFORM,
  type Clip,
  type ClipMask,
  type ClipSpeed,
  type MaskId,
  type MediaId,
  type ProjectFormat,
} from "@/modules/project";
import { matteTimeAt } from "../logic/masks";
import type { ImageCache } from "./engine.images";
import type { MediaSlotPool } from "./engine.slots";
import { syncSlot } from "./engine.sync";
import type { EngineOptions, MatteFrame, Slot } from "./engine.types";

const NONE: ReadonlyMap<MaskId, MatteFrame> = new Map();

/**
 * The matte files of masks whose kind has a source (`maskSources`: an auto mask's), for one
 * engine. A video matte takes a pooled element of its own, at path `<clip path>#mask:<mask id>`,
 * kept on the clip's source time; a still's matte comes from the image cache. A mask with no
 * matte now (none made, outside its range) is left out: it counts as off.
 */
export class MaskMattes {
  /** What each clip path's masks draw this frame, set by `prepare`. */
  private readonly current = new Map<string, Map<MaskId, Slot | string>>();
  /** The live preview, not a capture or an export. */
  private readonly live: boolean;

  constructor(
    private readonly pool: MediaSlotPool,
    private readonly images: ImageCache,
    private readonly options: EngineOptions,
  ) {
    this.live = (options.filterTarget ?? "preview") === "preview";
  }

  /** Starts a frame: what the last one drew is forgotten. */
  reset(): void {
    this.current.clear();
  }

  /** Whether masks of this kind are drawn from a matte file. */
  sourced(mask: ClipMask): boolean {
    return this.options.maskSource?.(mask.shape.kind) !== undefined;
  }

  /** The element paths a clip's mattes keep (for `MediaSlotPool.release`). */
  paths(clip: Clip, path: string): string[] {
    const masks = Object.values(clip.masks ?? {});
    return masks.filter((mask) => this.sourced(mask)).map((mask) => `${path}#mask:${mask.id}`);
  }

  /**
   * Gets the mattes of a clip's masks in place for `time`; false while one is still decoding.
   * `play` is the clip's rate while it plays, else null.
   */
  prepare(
    clip: Clip & { mediaId: MediaId },
    path: string,
    time: Micros,
    masks: readonly ClipMask[],
    speed: ClipSpeed,
    play: { rate: number; ramped: boolean } | null,
  ): boolean {
    let ready = true;
    for (const mask of masks) {
      const matte = this.options
        .maskSource?.(mask.shape.kind)
        ?.url(clip, mask, { reversed: speed.reversed, live: this.live });
      if (!matte) continue;
      if (matte.still) {
        this.images.want(matte.url, { raster: false });
        if (!this.images.ready(matte.url)) ready = false;
        this.keep(path, mask.id, matte.url);
        continue;
      }
      const at = matteTimeAt({ ...clip, speed }, time, matte, speed.reversed);
      if (at === null) continue;
      const key = `${path}#mask:${mask.id}`;
      const slot = this.pool.acquire(key, clip, "video", microsToSeconds(at), matte.url);
      if (!slot) continue;
      // A reversed copy mirrors on its own length (a frame longer than the range), as the picture's.
      const { duration } = slot.element;
      const copy = speed.reversed && Number.isFinite(duration) ? secondsToMicros(duration) : null;
      const exact = copy === null ? at : matteTimeAt({ ...clip, speed }, time, matte, true, copy)!;
      const seconds = microsToSeconds(exact);
      syncSlot(slot, seconds, play !== null && play.rate > 0, play?.rate ?? 1, play?.ramped);
      if (!this.pool.hasFrame(slot)) ready = false;
      this.keep(path, mask.id, slot);
    }
    return ready;
  }

  /** The matte frames of the clip at `path` to draw now, by mask id, fitted for `format`. */
  frames(path: string, format: ProjectFormat): ReadonlyMap<MaskId, MatteFrame> {
    const kept = this.current.get(path);
    if (!kept) return NONE;
    const out = new Map<MaskId, MatteFrame>();
    for (const [id, entry] of kept) {
      const frame = typeof entry === "string" ? this.images.picture(entry) : videoFrame(entry);
      if (!frame) continue;
      const { width, height } = clipPlacement(format, frame, IDENTITY_TRANSFORM);
      out.set(id, { ...frame, fitted: { width, height } });
    }
    return out;
  }

  private keep(path: string, id: MaskId, entry: Slot | string): void {
    let kept = this.current.get(path);
    if (!kept) this.current.set(path, (kept = new Map()));
    kept.set(id, entry);
  }
}

/** A matte element's frame, when it has one to draw. */
function videoFrame({ element }: Slot): Omit<MatteFrame, "fitted"> | null {
  if (!(element instanceof HTMLVideoElement) || element.error) return null;
  if (element.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || element.videoWidth === 0) {
    return null;
  }
  return { source: element, width: element.videoWidth, height: element.videoHeight };
}
