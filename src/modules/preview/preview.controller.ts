import { createLogger, LOCAL_ACTOR, type ActorId } from "@/core";
import type { ClipId, ClipTransform } from "@/modules/project";
import { GpuUnavailable } from "./gpu/gpu.errors";
import { createVirtualClock } from "./logic/virtual.clock";
import { createPicture, NO_CARDS_OWNER } from "./preview.picture";
import { createScrub } from "./preview.scrub";
import { createPreviewSound } from "./preview.sound";
import type {
  PlaybackClock,
  PreviewController,
  PreviewControllerDeps,
  PreviewEngine,
} from "./preview.types";
import { createViewport } from "./preview.viewport";

const log = createLogger("preview");

/** While paused, frames still decoding are retried for at most this many animation frames. */
const MAX_SETTLE_RETRIES = 180;

/**
 * Creates the preview controller of one kernel. Rendering follows the clock while playing and
 * redraws on demand while paused (no idle CPU use).
 */
export function createPreviewController(deps: PreviewControllerDeps): PreviewController {
  const { clock } = deps;
  let engine: PreviewEngine | null = null;
  /** Canvases attached, oldest first. Only the newest is drawn on, so two never fight. */
  const attached: HTMLCanvasElement[] = [];
  let stopEngine: (() => void) | null = null;
  let redrawQueued = false;
  let settleRetries = 0;
  /** Live transforms of a gesture in progress, drawn instead of the saved ones. */
  const transforms = new Map<ClipId, ClipTransform>();
  /** Live patches of clips' values, drawn over the saved ones. */
  const propsOverrides = new Map<ClipId, Record<string, unknown>>();
  const overrideListeners = new Set<(clipId: ClipId) => void>();

  /** Collaborators' playheads, made when first used. */
  const clocks = new Map<ActorId, PlaybackClock>();

  /** Live mix values, solo and the monitor: the engine attached later starts with them too. */
  const sound = createPreviewSound(() => engine);

  const scrub = createScrub({ ...deps, engine: () => engine, transforms, propsOverrides, redraw });

  /** Bypass, compare and viewer passes of the live canvas; reads the canvas drawn on now. */
  const picture = createPicture(() => attached.at(-1) ?? null);
  /** The engine's GPU is gone for good: it can't draw clips in space. */
  let gpuGone = false;
  const offPicture = picture.view.subscribe(() => {
    engine?.setPicture(picture.options());
    redraw();
  });

  function renderNow(): void {
    redrawQueued = false;
    if (!engine) return;
    const composition = deps.getComposition();
    if (!composition) {
      engine.pauseAll();
      return;
    }
    // A scrub slice playing owns the engine until it ends.
    if (scrub.drawSlice()) return;
    const project = deps.getProject();
    const time = clock.getTime();
    // A loop the playhead is before goes round at its end; otherwise playback stops at the end.
    const loop = clock.getLoop();
    const until = loop && time < loop.to ? loop.to : composition.duration;
    try {
      const playing = clock.isPlaying();
      engine.render(project, composition, time, playing, transforms, propsOverrides, until);
    } catch (error) {
      log.error("Render failed", error);
    }
    // A layer is still decoding: try again next frame (bounded, so a stuck file can't spin).
    if (!clock.isPlaying() && !engine.isSettled() && settleRetries < MAX_SETTLE_RETRIES) {
      settleRetries++;
      scheduleRedraw();
    }
  }

  function scheduleRedraw(): void {
    if (redrawQueued || clock.isPlaying()) return;
    redrawQueued = true;
    deps.requestFrame(renderNow);
  }

  /** Schedules one redraw on the next frame (coalesces bursts of events). */
  function redraw(): void {
    settleRetries = 0;
    scheduleRedraw();
  }

  /**
   * Draws clips in space again after they failed, unless the engine has no GPU. Only when the user starts playback or
   * a canvas comes: a failure that stays costs two frames, drawn flat too, and never asks for the next try itself.
   */
  function tryCards(): void {
    if (!gpuGone) picture.setFlat(NO_CARDS_OWNER, false);
  }

  /**
   * Makes the kernel's one engine, on its first canvas, following the clock and the project.
   * Returns what stops it, when no canvas is left (the app going away).
   */
  function start(canvas: HTMLCanvasElement): () => void {
    // A new engine has a GPU context of its own, which may work.
    gpuGone = false;
    tryCards();
    const current = deps.createEngine(canvas, redraw, picture.drawn, (error) => {
      gpuGone = error instanceof GpuUnavailable;
      picture.setFlat(NO_CARDS_OWNER, true);
    });
    current.setSound(sound.current());
    current.setPicture(picture.options());
    engine = current;

    const offTime = clock.onTime(() => {
      if (clock.isPlaying()) renderNow();
      else redraw();
    });
    const offPlaying = clock.onPlayingChange(() => {
      if (clock.isPlaying()) tryCards();
      else engine?.pauseAll();
      redraw();
    });
    // Keep the playhead inside the timeline when clips are removed or trimmed.
    // The module keeps the playhead and the loop inside the composition.
    const offProject = deps.subscribeProject(redraw);
    // A proxy becoming ready changes a file's URL; redraw so the engine reloads it.
    const offMedia = deps.subscribeMedia(redraw);

    return () => {
      offTime();
      offPlaying();
      offProject();
      offMedia();
      if (engine === current) engine = null;
      current.dispose();
    };
  }

  /**
   * The engine draws on the newest attached canvas only, so two never fight. Moving to another
   * canvas keeps the engine, its media elements and its sound graph: playback goes on without a
   * gap and the loudness keeps counting. The engine goes only when no canvas is left.
   */
  function drawOnTop(): void {
    const top = attached.at(-1);
    if (!top) {
      stopEngine?.();
      stopEngine = null;
      return;
    }
    if (engine) engine.setCanvas(top);
    else stopEngine = start(top);
    redraw();
  }

  function attachCanvas(canvas: HTMLCanvasElement): () => void {
    attached.push(canvas);
    tryCards();
    drawOnTop();
    let done = false;
    return () => {
      if (done) return;
      done = true;
      const index = attached.lastIndexOf(canvas);
      // Gone already: the controller was disposed, which emptied the list.
      if (index === -1) return;
      attached.splice(index, 1);
      drawOnTop();
    };
  }

  return {
    playback: clock,
    clockFor(actor) {
      if (actor === LOCAL_ACTOR) return clock;
      let virtual = clocks.get(actor);
      if (!virtual) {
        virtual = createVirtualClock(() => deps.getDuration(actor), clock.getTime());
        clocks.set(actor, virtual);
      }
      return virtual;
    },
    dropClock(actor) {
      clocks.get(actor)?.dispose();
      clocks.delete(actor);
    },
    attachCanvas,
    redraw,
    scrub: (time) => scrub.scrub(time),
    holdScrub: () => scrub.hold(),
    isScrubbing: () => scrub.scrubbing(),
    onScrubbingChange: (listener) => scrub.onChange(listener),
    captureAt: (time, compositionId, options) =>
      deps.capture.captureAt(time, compositionId, options),
    createRenderer: (options) => deps.createRenderer(options),
    videoLevels: () => deps.videoLevels(),
    gpuAvailable: () => deps.gpuAvailable(),
    previewTransform(clipId, transform) {
      if (transform) transforms.set(clipId, transform);
      else transforms.delete(clipId);
      redraw();
    },
    previewProps(clipId, patch) {
      if (patch) propsOverrides.set(clipId, patch);
      else propsOverrides.delete(clipId);
      redraw();
      overrideListeners.forEach((listener) => listener(clipId));
    },
    onPropsOverride(listener) {
      overrideListeners.add(listener);
      return () => void overrideListeners.delete(listener);
    },
    propsOverride: (clipId) => propsOverrides.get(clipId),
    viewport: createViewport(),
    sound: sound.sound,
    picture: {
      view: picture.view,
      setBypass: picture.setBypass,
      setCompare: picture.setCompare,
      setViewerPasses: picture.setViewerPasses,
      setFlat: picture.setFlat,
      onFrame: picture.onFrame,
      readFrame: picture.readFrame,
    },
    dispose() {
      offPicture();
      scrub.dispose();
      clock.pause();
      attached.length = 0;
      drawOnTop();
      deps.capture.dispose();
      for (const virtual of clocks.values()) virtual.dispose();
      clocks.clear();
    },
  };
}
