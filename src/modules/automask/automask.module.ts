import { appOverlays, defineModule, notify } from "@/core";
import { inspectorSections } from "@/modules/inspector";
import { maskRowActions, maskTools } from "@/modules/mask";
import { mediaRef } from "@/modules/media";
import { maskSources, previewOverlays, previewRef } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { settingsSections } from "@/modules/settings";
import { timelineOverlays } from "@/modules/timeline";
import {
  addAutoMask,
  cancelAutoMask,
  setAutoOptions,
  setAutoPrompt,
  trackAutoMask,
} from "./automask.commands";
import { followAutomask } from "./automask.follow";
import { toPath } from "./automask.path.commands";
import { createAutomaskJobs } from "./automask.jobs";
import { automaskMcpTools } from "./automask.mcp";
import { automaskRef } from "./automask.ref";
import { createAutomaskService } from "./automask.service";
import { createAutoMaskSource } from "./automask.sources";
import { createAutomaskSettings, createAutomaskStatus, createAutomaskUi } from "./automask.store";
import type { AutomaskService } from "./automask.types";
import { createAutoRowAction } from "./automask.rows";
import { drawChanged } from "./logic/status";
import { AutoMarks, AutoPicking, AutoSection, AutoSettings, AutoTool, ConvertHost } from "./ui";

/** Auto masks: shapes that follow an object you click on. */
export const automaskModule = defineModule({
  ref: automaskRef,
  name: "Auto mask",
  tier: "feature",
  requires: [
    "project",
    "mask",
    "media",
    "settings",
    "preview",
    "transform",
    "inspector",
    "timeline",
  ],
  commands: [addAutoMask, setAutoPrompt, setAutoOptions, trackAutoMask, cancelAutoMask, toPath],
  mcpTools: automaskMcpTools,
  async setup({ bus, contribute, onDispose, require, log }) {
    const { store: project } = require(projectRef);
    const media = require(mediaRef);
    const preview = require(previewRef);
    const native = createAutomaskService();
    const settings = createAutomaskSettings();
    const status = createAutomaskStatus();
    const ui = createAutomaskUi();
    const jobs = createAutomaskJobs(native, status, ui, log);
    onDispose(() => jobs.dispose());
    // Clear deletes the files: the queue forgets them and makes what's wanted again.
    const service: AutomaskService = { ...native, clear: () => native.clear().then(jobs.forget) };
    // The saved choice reaches the native side at start; a failure leaves it on Auto.
    void service.setDevice(settings.getState().device).catch(() => undefined);
    onDispose(await service.listenToNotices((message) => notify("info", message)));
    onDispose(followAutomask(project, media, ui, jobs));
    // A new matte (or its state) changes what the paused preview shows; progress doesn't.
    onDispose(status.subscribe((next, prev) => drawChanged(next, prev) && preview.redraw()));
    contribute(maskSources, createAutoMaskSource(project, media, status, jobs, ui));
    onDispose(ui.subscribe((next, prev) => next.picking !== prev.picking && preview.redraw()));
    contribute(previewOverlays, { id: "automask.picking", component: AutoPicking });
    contribute(appOverlays, { id: "automask.convert", component: ConvertHost });
    contribute(maskTools, { id: "automask.tool", order: 10, component: AutoTool });
    contribute(maskRowActions, createAutoRowAction(bus, ui, jobs));
    contribute(timelineOverlays, { id: "automask.marks", component: AutoMarks });
    contribute(inspectorSections, {
      id: "automask.section",
      tab: "mask",
      title: "Auto mask",
      order: 50,
      appliesTo: ({ clip }) => Object.values(clip.masks ?? {}).some((m) => m.shape.kind === "auto"),
      bare: true,
      component: AutoSection,
    });
    contribute(settingsSections, {
      id: "automask.settings",
      label: "Auto mask",
      order: 30,
      component: AutoSettings,
    });
    return { api: { service, settings, status, ui, jobs } };
  },
});
