import {
  appMenuItems,
  appOverlays,
  defineModule,
  keybindings,
  notify,
  toAppError,
  topBarItems,
} from "@/core";
import { mediaRef } from "@/modules/media";
import { previewRef } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { createPickers } from "./workspace.ask";
import {
  askOpen,
  openProject,
  askSaveAs,
  saveProject,
  showStart,
  workspaceCommands,
} from "./workspace.commands";
import { workspaceMcpTools } from "./workspace.mcp";
import { relinkKinds } from "./workspace.points";
import { workspaceRef } from "./workspace.ref";
import { onWindowClose } from "./workspace.service";
import { createWorkspace } from "./workspace.session";
import type { WorkspaceApi } from "./workspace.types";
import { MediaRelinkRows, ProjectTitle, RelinkHost, StartScreen } from "./ui";
import { workspaceConfig } from "./workspace.config";

/** The open project: the start screen, saving, opening, the recent list. */
export const workspaceModule = defineModule({
  ref: workspaceRef,
  name: "Workspace",
  tier: "core",
  requires: ["project", "element", "media", "preview", "composition"],
  commands: workspaceCommands,
  mcpTools: workspaceMcpTools,
  async setup({ bus, history, log, contribute, require, onDispose }) {
    const core = createWorkspace({
      project: require(projectRef),
      media: require(mediaRef),
      preview: require(previewRef),
      nameOf: history.nameOf,
    });
    onDispose(core.dispose);
    const api: WorkspaceApi = { ...core, ...createPickers(bus, core) };
    // Read before the first paint, so the start screen's rows don't arrive late.
    await core.recents.load();
    const checked = core.recents
      .refresh()
      .catch((error: unknown) => log.warn("Could not check the recent files", error));
    // An offline network path can take the OS timeout; it mustn't hold up the start.
    await Promise.race([
      checked,
      new Promise((done) => setTimeout(done, workspaceConfig.start.wait)),
    ]);

    let warned = false;
    try {
      const stop = await onWindowClose(async () => {
        await core.prepareLeave();
        const refused = await core.leave().then(
          () => null,
          (error: unknown) => toAppError(error).message.replace(/\.?$/, "."),
        );
        if (refused === null || warned) return true;
        warned = true;
        notify("error", `${refused} Close again to quit without saving.`);
        return false;
      });
      onDispose(stop);
    } catch (error) {
      log.warn("Saving on close is unavailable", error);
    }

    contribute(
      appOverlays,
      { id: "workspace.start", component: StartScreen },
      { id: "workspace.relink", component: RelinkHost },
    );
    contribute(relinkKinds, {
      id: "workspace.media",
      order: 0,
      note: "Media files in the same folder are found together.",
      component: MediaRelinkRows,
    });
    contribute(topBarItems, { id: "workspace.title", slot: "left", component: ProjectTitle });
    const key = (id: string, keyName: string, command: string, shift = false) => ({
      id: `workspace.${id}`,
      key: keyName,
      mod: true,
      shift,
      resolve: () => ({ command, input: {} }),
    });
    contribute(
      keybindings,
      key("save", "s", saveProject.id),
      key("save-as", "s", askSaveAs.id, true),
      key("open", "o", askOpen.id),
      key("home", "n", showStart.id),
    );
    const entry = (id: string, label: string, order: number) => ({
      id: `workspace.${id}`,
      menu: "File",
      label,
      order,
      keybinding: `workspace.${id === "new" ? "home" : id}`,
    });
    contribute(
      appMenuItems,
      entry("new", "New project…", 10),
      entry("open", "Open…", 20),
      {
        id: "workspace.recent",
        menu: "File",
        label: "Open recent",
        order: 30,
        items: () => {
          const { items, gone } = core.recents.store.getState();
          return items
            .filter(({ path }) => !gone.includes(path))
            .slice(0, workspaceConfig.recent.inMenu)
            .map(({ name, path }) => ({
              label: name,
              onSelect: () => void core.prepareLeave().then(() => bus.run(openProject, { path })),
            }));
        },
      },
      entry("save", "Save", 40),
      entry("save-as", "Save As…", 50),
    );
    return { api };
  },
});
