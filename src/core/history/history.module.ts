import { z } from "zod";
import { commandTool, defineMcpTool, textResult } from "../mcp/mcp.tool";
import { defineModule, defineModuleRef } from "../module/module.define";
import type { ModuleDefinition } from "../module/module.types";
import { appMenuItems, keybindings } from "../shell/shell.points";
import type { KeyShortcut } from "../shell/shell.types";
import { createHistoryCommands } from "./history.commands";
import type { History } from "./history.types";

/** The keys of undo, for what gives them another meaning for a moment, as a drag that they cancel. */
export const undoShortcut: KeyShortcut = { key: "z", mod: true };

/** Handle of the built-in history module. */
export const historyRef = defineModuleRef("history");

/**
 * The built-in `history` module: undo/redo commands and tools over the kernel's shared history.
 * Created per kernel because its commands close over that kernel's `History`.
 */
export function createHistoryModule(history: History): ModuleDefinition {
  const { undo, redo, undoFor } = createHistoryCommands(history);
  return defineModule({
    ref: historyRef,
    name: "History",
    tier: "core",
    commands: [undo, redo, undoFor],
    mcpTools: [
      commandTool(undo, { name: "history_undo", writes: true }),
      commandTool(redo, { name: "history_redo", writes: true }),
      defineMcpTool({
        name: "history_list",
        description:
          "Lists the undoable steps, oldest first, with who made each one (origin: user, agent or plugin; actor: which one). canUndo, canRedo, undoLabel and redoLabel are yours (what history_undo and history_redo would act on); past holds every actor's steps.",
        input: z.object({}),
        readOnly: true,
        handler(_input, { history: h, caller }) {
          const undoLabel = h.undoLabelOf(caller.key);
          const redoLabel = h.redoLabelOf(caller.key);
          return textResult({
            ...h.getSnapshot(),
            canUndo: undoLabel !== null,
            canRedo: redoLabel !== null,
            undoLabel,
            redoLabel,
          });
        },
      }),
    ],
    setup(ctx) {
      const run = (command: string) => () => ({ command, input: {} });
      ctx.contribute(
        keybindings,
        { id: "history.undo", ...undoShortcut, resolve: run(undo.id) },
        { id: "history.redo", key: "z", mod: true, shift: true, resolve: run(redo.id) },
        { id: "history.redo-y", key: "y", mod: true, resolve: run(redo.id) },
      );
      ctx.contribute(
        appMenuItems,
        {
          id: "history.undo",
          menu: "Edit",
          label: "Undo",
          order: 10,
          keybinding: "history.undo",
          enabled: () => history.getSnapshot().canUndo,
        },
        {
          id: "history.redo",
          menu: "Edit",
          label: "Redo",
          order: 20,
          keybinding: "history.redo",
          enabled: () => history.getSnapshot().canRedo,
        },
      );
      return {};
    },
  });
}
