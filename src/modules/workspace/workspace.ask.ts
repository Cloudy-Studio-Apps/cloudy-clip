import { open, save } from "@tauri-apps/plugin-dialog";
import { notify, toAppError, type CommandBus } from "@/core";
import { PROJECT_EXTENSION } from "./logic/names";
import { openProject, saveProjectAs } from "./workspace.commands";
import type { WorkspaceCore } from "./workspace.types";

const FILTERS = [{ name: "Cloudy Clip project", extensions: [PROJECT_EXTENSION] }];

/**
 * The file pickers. Each waits for a person, so it runs outside the bus, which would otherwise
 * hold every other command until they answer, and runs its command after (opening another
 * project finishes the leave tasks first).
 */
export function createPickers(bus: CommandBus, workspace: WorkspaceCore) {
  const ask = (picking: () => Promise<void>) =>
    void picking().catch((error: unknown) => notify("error", toAppError(error).message));
  return {
    askOpen() {
      ask(async () => {
        const path = await open({ multiple: false, directory: false, filters: FILTERS });
        if (!path) return;
        await workspace.prepareLeave();
        await bus.run(openProject, { path });
      });
    },
    askSaveAs() {
      ask(async () => {
        const { name } = workspace.session.getState();
        const defaultPath = `${await workspace.folder()}/${name}.${PROJECT_EXTENSION}`;
        const path = await save({ defaultPath, filters: FILTERS });
        if (path) await bus.run(saveProjectAs, { path });
      });
    },
  };
}
