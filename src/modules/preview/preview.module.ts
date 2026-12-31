import {
  defineModule,
  EDITOR_PAGE,
  appMenuItems,
  appPages,
  keybindings,
  layoutPanels,
  LOCAL_ACTOR,
  pagesRef,
} from "@/core";
import { elementRef } from "@/modules/element";
import { fontsRef } from "@/modules/fonts";
import { junctionRef } from "@/modules/junction";
import { mediaRef } from "@/modules/media";
import { frameDuration, projectRef, type MediaId } from "@/modules/project";
import { HtmlMediaEngine } from "./engine/engine.html";
import { createGpuRunner } from "./gpu/gpu.runner";
import { rememberPlayheads } from "./logic/playheads";
import { createCapture, createFrameRenderer } from "./preview.capture";
import { createPlaybackClock } from "./preview.clock";
import { createPreviewController } from "./preview.controller";
import { createFilters } from "./preview.filters";
import { createVideoLevelsMeter } from "./preview.levels";
import { previewCommands, seek, togglePlay } from "./preview.commands";
import { previewMcpTools } from "./preview.mcp";
import { previewRef } from "./preview.ref";
import type { PreviewCaptureDeps } from "./preview.types";
import { clipMixes, maskSources, previewOverlays } from "./preview.points";
import { FieldGuide, PreviewPanel } from "./ui";

/** The playback clock, the preview engine and the preview panel. */
export const previewModule = defineModule({
  ref: previewRef,
  name: "Preview",
  tier: "core",
  requires: ["project", "element", "junction", "media", "fonts"],
  commands: previewCommands,
  mcpTools: previewMcpTools,
  setup(ctx) {
    const { store: project, view } = ctx.require(projectRef);
    const media = ctx.require(mediaRef);
    const fonts = ctx.require(fontsRef);
    const elements = ctx.require(elementRef);
    const junctions = ctx.require(junctionRef);
    const openComposition = (actor = LOCAL_ACTOR) => {
      const id = view.openFor(actor);
      return id === null ? null : (project.getState().compositions[id] ?? null);
    };
    const clock = createPlaybackClock(
      () => openComposition()?.duration ?? 0,
      () => {
        const open = openComposition();
        return open ? frameDuration(open.format) : 0;
      },
    );
    // Measured once per kind of video per kernel; every engine asks at each video frame.
    // The live preview shows a kind's levels as soon as they are known.
    let live = true;
    ctx.onDispose(() => {
      live = false;
    });
    const levels = createVideoLevelsMeter(media, ctx.log, () => live && controller.redraw());
    const tagsOf = (id: MediaId) => media.getProbe(id)?.proxy?.meta?.colorTags;
    const importedTags = () =>
      Object.values(media.probes.getState().probes).flatMap(
        (probe) => probe.proxy?.meta?.colorTags ?? [],
      );
    // Picture and frame filters, read by every engine at each frame.
    const filters = createFilters(ctx.points, ctx.log);
    // What still pictures are drawn with besides the project: styles and packs, faces of fonts.
    let surroundings = 0;
    ctx.onDispose(ctx.points.subscribe(() => void surroundings++));
    const engineOptions = {
      mediaUrl: media.mediaUrl,
      reversedUrl: (id: string) => media.reversedUrl(id, false),
      whenReversed: (id: string, done: () => void) =>
        void media.prepareReversed(id, false).then(done, () => undefined),
      denoisedUrl: media.denoisedUrl,
      fileDuration: (id: string) => media.getProbe(id)?.duration,
      imageFrames: media.imageFrames,
      elements,
      junctions,
      videoLevels: (id: MediaId) => levels.current(tagsOf(id)),
      filters: filters.current,
      clipMixes: () => ctx.points.get(clipMixes),
      surroundings: () => surroundings,
      maskSource: (kind: string) => ctx.points.get(maskSources).find((s) => s.kind === kind),
    };
    const captureDeps: PreviewCaptureDeps = {
      getProject: () => project.getState(),
      getComposition: (id) => project.getState().compositions[id] ?? null,
      ensureFont: (request) => fonts.ensure(request),
      fontMissing: (request) => fonts.status(request) === "missing",
      levelsSettled: () => levels.settled(importedTags()),
      createEngine: (canvas, ensureFont, target, options) =>
        new HtmlMediaEngine(canvas, {
          ...engineOptions,
          ...options,
          filterTarget: target,
          ensureFont,
          onFrameReady: () => undefined,
          pictureOnly: true,
          gpu: createGpuRunner(),
        }),
    };
    // A runner opens its context on first ask: a throwaway one tells whether the GPU works.
    let gpuKnown: boolean | null = null;
    const gpuAvailable = () => {
      if (gpuKnown === null) {
        const probe = createGpuRunner();
        gpuKnown = probe.available;
        probe.dispose();
      }
      return gpuKnown;
    };
    const controller = createPreviewController({
      clock,
      getProject: () => project.getState(),
      getComposition: openComposition,
      getDuration: (actor) => openComposition(actor)?.duration ?? 0,
      subscribeProject(listener) {
        const offProject = project.subscribe(listener);
        const offView = view.store.subscribe(listener);
        return () => {
          offProject();
          offView();
        };
      },
      subscribeMedia: (listener) => media.probes.subscribe(listener),
      createEngine: (canvas, onFrameReady, onDrawn, onCardsFailed) =>
        new HtmlMediaEngine(canvas, {
          ...engineOptions,
          ensureFont: (request) => fonts.ensure(request),
          onFrameReady,
          onDrawn,
          filterTarget: "preview",
          filterFailed: filters.failed,
          maskFailed: filters.maskFailed,
          mixWithoutGpu: filters.mixWithoutGpu,
          cardFailed(error) {
            filters.cardFailed(error);
            onCardsFailed(error);
          },
          gpu: createGpuRunner(),
          capPasses: true,
        }),
      requestFrame: (callback) => void requestAnimationFrame(callback),
      capture: createCapture(captureDeps),
      createRenderer: (options) => createFrameRenderer(captureDeps, options),
      videoLevels: async () => {
        await Promise.all([...new Set(importedTags())].map((tags) => levels.measure(tags)));
      },
      gpuAvailable: () => gpuAvailable(),
    });
    // Each composition keeps its playhead and loop: a switch stops playback and goes where this
    // one was.
    const playheads = rememberPlayheads();
    let shown = view.openFor(LOCAL_ACTOR);
    const followOpen = () => {
      const next = view.openFor(LOCAL_ACTOR);
      if (next === shown) return;
      const left = { time: clock.getTime(), loop: clock.getLoop() };
      const { time, loop } = playheads.switchTo(shown, next, left);
      shown = next;
      clock.pause();
      clock.seek(time);
      // One that no longer fits (shortened meanwhile) goes.
      if (!clock.setLoop(loop)) clock.setLoop(null);
    };
    // Clips removed or trimmed: the playhead stays inside, and a loop past the end is clamped
    // (or goes when under a frame is left), with or without a preview on screen.
    const keepInside = () => {
      const duration = openComposition()?.duration ?? 0;
      if (clock.getTime() > duration) clock.seek(duration);
      const loop = clock.getLoop();
      if (loop && loop.to > duration && !clock.setLoop(loop)) clock.setLoop(null);
    };
    const follow = () => {
      followOpen();
      keepInside();
    };
    ctx.onDispose(view.store.subscribe(follow));
    ctx.onDispose(project.subscribe(follow));
    // A filter contributed or removed changes every picture.
    ctx.onDispose(filters.onChange(() => controller.redraw()));
    // A font arriving (or failing) changes how text is drawn and measured.
    ctx.onDispose(
      fonts.onLoaded(() => {
        surroundings++;
        controller.redraw();
      }),
    );
    // Another page covers the preview, so nothing should keep playing behind it, unless the page
    // asks to keep playback going.
    ctx.onDispose(
      ctx.require(pagesRef).store.subscribe(({ active }) => {
        if (active === EDITOR_PAGE) return;
        const page = ctx.points.get(appPages).find((p) => p.id === active);
        if (!page?.keepsPlayback) clock.pause();
      }),
    );
    ctx.onDispose(() => {
      controller.dispose();
      clock.dispose();
    });

    ctx.contribute(previewOverlays, { id: "preview.fieldGuide", component: FieldGuide });
    ctx.contribute(
      appMenuItems,
      {
        id: "preview.play",
        menu: "Playback",
        label: "Play or pause",
        order: 10,
        keybinding: "preview.toggle-play",
      },
      {
        id: "preview.start",
        menu: "Playback",
        label: "Back to start",
        order: 20,
        keybinding: "preview.seek-start",
      },
    );
    ctx.contribute(layoutPanels, {
      id: "preview.panel",
      title: "Preview",
      slot: "main",
      component: PreviewPanel,
    });
    ctx.contribute(
      keybindings,
      {
        id: "preview.toggle-play",
        key: " ",
        resolve: () => ({ command: togglePlay.id, input: {} }),
      },
      {
        id: "preview.seek-start",
        key: "home",
        resolve: () => ({ command: seek.id, input: { time: 0 } }),
      },
    );
    return { api: controller };
  },
});
