import { defineModule, notify } from "@/core";
import { settingsSections } from "@/modules/settings";
import { addAutoMask, setAutoOptions, setAutoPrompt, trackAutoMask } from "./automask.commands";
import { automaskMcpTools } from "./automask.mcp";
import { automaskRef } from "./automask.ref";
import { createAutomaskService } from "./automask.service";
import { createAutomaskSettings, createAutomaskStatus, createAutomaskUi } from "./automask.store";
import { AutoSettings } from "./ui";

/** Auto masks: shapes that follow an object you click on. */
export const automaskModule = defineModule({
  ref: automaskRef,
  name: "Auto mask",
  tier: "feature",
  requires: ["project", "mask", "media", "settings"],
  commands: [addAutoMask, setAutoPrompt, setAutoOptions, trackAutoMask],
  mcpTools: automaskMcpTools,
  async setup({ contribute, onDispose }) {
    const service = createAutomaskService();
    const settings = createAutomaskSettings();
    // The saved choice reaches the native side at start; a failure leaves it on Auto.
    void service.setDevice(settings.getState().device).catch(() => undefined);
    onDispose(await service.listenToNotices((message) => notify("info", message)));
    contribute(settingsSections, {
      id: "automask.settings",
      label: "Auto mask",
      order: 30,
      component: AutoSettings,
    });
    return {
      api: { service, settings, status: createAutomaskStatus(), ui: createAutomaskUi() },
    };
  },
});
