import { defineModule, notify } from "@/core";
import { maskTools } from "@/modules/mask";
import { mediaRef } from "@/modules/media";
import { maskSources, previewOverlays, previewRef } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { settingsSections } from "@/modules/settings";
import {
  addAutoMask,
  cancelAutoMask,
  setAutoOptions,
  setAutoPrompt,
  trackAutoMask,
} from "./automask.commands";
import { followAutomask } from "./automask.follow";
import { createAutomaskJobs } from "./automask.jobs";
import { automaskMcpTools } from "./automask.mcp";
import { automaskRef } from "./automask.ref";
import { createAutomaskService } from "./automask.service";
import { createAutoMaskSource } from "./automask.sources";
import { createAutomaskSettings, createAutomaskStatus, createAutomaskUi } from "./automask.store";
import type { AutomaskService } from "./automask.types";
import { AutoPicking, AutoSettings, AutoTool } from "./ui";

/** Auto masks: shapes that follow an object you click on. */
export const automaskModule = defineModule({
  ref: automaskRef,
  name: "Auto mask",
  tier: "feature",
  requires: ["project", "mask", "media", "settings", "preview", "transform"],
  commands: [addAutoMask, setAutoPrompt, setAutoOptions, trackAutoMask, cancelAutoMask],
  mcpTools: automaskMcpTools,
  async setup({ contribute, onDispose, require, log }) {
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
    // A new matte (or its state) changes what the paused preview shows.
    onDispose(status.subscribe(() => preview.redraw()));
    contribute(maskSources, createAutoMaskSource(project, media, status, jobs));
    contribute(previewOverlays, { id: "automask.picking", component: AutoPicking });
    contribute(maskTools, { id: "automask.tool", order: 10, component: AutoTool });
    contribute(settingsSections, {
      id: "automask.settings",
      label: "Auto mask",
      order: 30,
      component: AutoSettings,
    });
    return { api: { service, settings, status, ui, jobs } };
  },
});
