import type { Micros } from "@/core";
import type { FontRequest } from "@/modules/fonts";
import {
  IDENTITY_COMPOSITE,
  IDENTITY_SPACE,
  IDENTITY_TRANSFORM,
  type ClipId,
  type Composition,
  type CompositionId,
  type ProjectState,
} from "@/modules/project";
import type {
  CaptureOptions,
  FrameRenderer,
  FrameRendererOptions,
  PreviewCapture,
  PreviewCaptureDeps,
  PreviewEngine,
} from "./preview.types";

/** How long a frame may take to decode. */
const SETTLE_LIMIT_MS = 3000;
/** Pause between looks at the decoders. Timers, not frames: frames stop on a hidden window. */
const SETTLE_POLL_MS = 30;
/** The offscreen engine holds decoders, so it goes once nobody has captured for this long. */
const IDLE_DISPOSE_MS = 30_000;
/** A frame of a renderer may wait for a slow disk or a file that seeks badly. */
const RENDER_SETTLE_LIMIT_MS = 30_000;
/** Going through frames, every wasted pause adds up over the whole video. */
const RENDER_POLL_MS = 4;

/** Draws one moment on `engine` until every layer is in, or fails past `limitMs`. `bare` as in `CaptureOptions`. */
async function settle(
  engine: PreviewEngine,
  project: ProjectState,
  composition: Composition,
  time: Micros,
  limitMs: number,
  pollMs: number,
  fontsPending: () => boolean,
  resetFonts: () => void,
  bare?: ClipId,
): Promise<void> {
  const deadline = performance.now() + limitMs;
  const transforms = bare ? new Map([[bare, IDENTITY_TRANSFORM]]) : undefined;
  const still = { motion: {}, composite: IDENTITY_COMPOSITE, space: IDENTITY_SPACE };
  const live = bare ? new Map([[bare, still]]) : undefined;
  for (;;) {
    resetFonts();
    engine.render(project, composition, time, false, transforms, live);
    const settled = engine.isSettled();
    if (settled && !fontsPending()) return;
    if (performance.now() > deadline) {
      // A font still loading is drawn with Inter; a frame that won't decode has no fallback.
      if (settled) return;
      throw new Error("The frame did not decode in time");
    }
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}

/**
 * Captures frames on an engine of its own, on a canvas that is never shown. It shares nothing
 * with the user's preview, so it doesn't move their playhead, and it works with the window hidden
 * or the preview panel closed.
 */
export function createCapture(deps: PreviewCaptureDeps): PreviewCapture {
  let engine: PreviewEngine | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let waitingForFont = false;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  function ensureFont(request: FontRequest): boolean {
    const ready = deps.ensureFont(request);
    if (!ready && !deps.fontMissing(request)) waitingForFont = true;
    return ready;
  }

  function drop(): void {
    clearTimeout(idleTimer);
    engine?.dispose();
    engine = null;
    canvas = null;
  }

  async function capture(
    time: Micros,
    compositionId: CompositionId,
    { bypassFilters = false, only, bare = false, flat = false, filters }: CaptureOptions,
  ): Promise<string> {
    clearTimeout(idleTimer);
    await deps.levelsSettled();
    const project = deps.getProject();
    const composition = deps.getComposition(compositionId);
    if (!composition) throw new Error("That composition no longer exists");
    canvas ??= document.createElement("canvas");
    engine ??= deps.createEngine(canvas, ensureFont, "capture");
    canvas.width = composition.format.width;
    canvas.height = composition.format.height;
    // Never the viewer's bypass, compare or passes: only what this capture asks for.
    engine.setPicture({
      bypass: bypassFilters,
      compare: null,
      viewer: [],
      only: only ?? null,
      flat,
      filters,
    });

    await settle(
      engine,
      project,
      composition,
      time,
      SETTLE_LIMIT_MS,
      SETTLE_POLL_MS,
      () => waitingForFont,
      () => {
        waitingForFont = false;
      },
      bare ? only : undefined,
    );
    const data = await engine.captureFrame();
    idleTimer = setTimeout(drop, IDLE_DISPOSE_MS);
    return data;
  }

  return {
    captureAt(time, compositionId, options = {}) {
      const result = queue.then(() => capture(time, compositionId, options));
      queue = result.catch(() => undefined);
      return result;
    },
    dispose: drop,
  };
}

/** A hidden engine for going through one composition, frame by frame. */
export function createFrameRenderer(
  deps: PreviewCaptureDeps,
  { project, compositionId, ...options }: FrameRendererOptions,
): FrameRenderer {
  const composition = project.compositions[compositionId];
  if (!composition) throw new Error("That composition no longer exists");
  let waitingForFont = false;
  const ensureFont = (request: FontRequest) => {
    const ready = deps.ensureFont(request);
    if (!ready && !deps.fontMissing(request)) waitingForFont = true;
    return ready;
  };
  const canvas = document.createElement("canvas");
  canvas.width = composition.format.width;
  canvas.height = composition.format.height;
  const engine = deps.createEngine(canvas, ensureFont, "export", options);
  return {
    async frameAt(time) {
      await deps.levelsSettled();
      await settle(
        engine,
        project,
        composition,
        time,
        RENDER_SETTLE_LIMIT_MS,
        RENDER_POLL_MS,
        () => waitingForFont,
        () => {
          waitingForFont = false;
        },
      );
      return engine.readPixels();
    },
    dispose: () => engine.dispose(),
  };
}
