import { getCurrentWebview } from "@tauri-apps/api/webview";
import { Images, SquarePlay } from "lucide-react";
import { appMenuItems, appPages, defineModule, layoutPanels } from "@/core";
import { elements } from "@/modules/element";
import { projectRef } from "@/modules/project";
import { mediaBinCommands } from "./media.bin.commands";
import { importMedia, mediaCommands } from "./media.commands";
import { mediaInfoCommands } from "./media.info.commands";
import { frameIndexesAt } from "./logic/animation";
import { mediaElement } from "./media.element";
import { mediaMcpTools } from "./media.mcp";
import { createProbeQueue } from "./media.probe";
import { mediaRef } from "./media.ref";
import { createMediaFiles } from "./media.files";
import { createPeaks } from "./media.peaks";
import {
  createMediaService,
  listDisks,
  readFileFacts,
  revealFile,
  scanPeaks,
} from "./media.service";
import { createMediaState } from "./media.store";
import { createDerivedFiles } from "./media.derived";
import { createLibraryView } from "./media.view.store";
import { MEDIA_PAGE } from "./media.ref";
import { MediaLibrary, MediaPage } from "./ui";
import { pickMedia } from "./ui/media.pick";

/** Importing files, reading their metadata, proxies, and the media library panel. */
export const mediaModule = defineModule({
  ref: mediaRef,
  name: "Media",
  tier: "core",
  requires: ["project", "element"],
  commands: [...mediaCommands, ...mediaBinCommands, ...mediaInfoCommands],
  mcpTools: mediaMcpTools,
  async setup({ bus, log, contribute, require, onDispose }) {
    contribute(elements, mediaElement);
    const project = require(projectRef).store;
    const state = createMediaState();
    const view = createLibraryView();
    const { fileDrop, getProbe } = state;
    const service = createMediaService(state);
    await service.init();
    // Each cleanup is registered as soon as its resource exists, so a later failure leaks nothing.
    onDispose(await service.listenToProxies());
    const probes = createProbeQueue({
      state,
      mediaUrl: service.mediaUrl,
      frameUrl: service.frameUrl,
    });
    onDispose(() => probes.dispose());

    // Deleted, undone or from another project: an open bin that's gone falls back to Master.
    onDispose(
      project.subscribe((next) => {
        const { place } = view.getState();
        if (place.kind !== "bin" || place.binId === null || next.bins[place.binId]) return;
        view.setState({ place: { kind: "bin", binId: null } });
      }),
    );

    const peaks = createPeaks(
      scanPeaks,
      (id) => project.getState().media[id]?.path,
      (id) => getProbe(id)?.revision,
    );
    onDispose(() => peaks.dispose());

    const files = createMediaFiles({ project, state, probes });
    onDispose(files.follow());

    // Files dropped onto the window from the OS.
    try {
      const unlistenDrop = await getCurrentWebview().onDragDropEvent((event) => {
        const payload = event.payload;
        if (payload.type === "enter" || payload.type === "over") {
          if (!fileDrop.getState().active) fileDrop.setState({ active: true });
        } else {
          fileDrop.setState({ active: false });
          if (payload.type === "drop" && payload.paths.length > 0) {
            const { place } = view.getState();
            const binId = place.kind === "bin" ? (place.binId ?? undefined) : undefined;
            void bus.run(importMedia, { paths: payload.paths, binId });
          }
        }
      });
      onDispose(unlistenDrop);
    } catch (error) {
      log.warn("File drop is unavailable", error);
    }

    contribute(layoutPanels, {
      id: "media.library",
      title: "Media",
      slot: "side",
      icon: SquarePlay,
      component: MediaLibrary,
    });
    contribute(appMenuItems, {
      id: "media.import",
      menu: "File",
      label: "Import media…",
      order: 60,
      run: () => void pickMedia(bus, view),
    });
    contribute(appPages, {
      id: MEDIA_PAGE,
      label: "Media",
      icon: Images,
      order: 10,
      component: MediaPage,
    });

    return {
      api: {
        probes: state.probes,
        fileDrop,
        getProbe,
        waitForProbe: state.waitForProbe,
        pictureMeta: state.pictureMeta,
        peaks: peaks.peaks,
        peaksNow: peaks.peaksNow,
        onPeaks: peaks.onPeaks,
        mediaUrl: service.mediaUrl,
        prepareMaster: service.prepareMaster,
        masterUrl: service.masterUrl,
        derivedFileUrl: service.derivedFileUrl,
        levelsClip: service.levelsClip,
        ...createDerivedFiles(service, (id) => getProbe(id)?.revision),
        animation: state.animation,
        imageFrames(id, elapsed, ahead) {
          const animation = state.animation(id);
          if (!animation) return [service.mediaUrl(id)];
          return frameIndexesAt(animation, elapsed, ahead).map((n) => service.frameUrl(id, n));
        },
        restore: files.restore,
        prepareFile: files.prepareFile,
        takePrepared: files.takePrepared,
        fileFacts: readFileFacts,
        listDisks,
        revealFile,
        view,
      },
    };
  },
});
