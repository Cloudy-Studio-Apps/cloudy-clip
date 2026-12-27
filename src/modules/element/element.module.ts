import { defineModule } from "@/core";
import { keyTargets } from "@/modules/animation";
import { elementCommands } from "./element.commands";
import { elementKeys } from "./element.keys";
import { elementMcpTools } from "./element.mcp";
import { elementRef } from "./element.ref";
import { createElementApi } from "./element.registry";

/**
 * Kinds of clip: the `elements`, `sharedGroups` and `propTypes` points, the registry that reads
 * them, the generic commands that change any element's values, and those values as keyable ones.
 */
export const elementModule = defineModule({
  ref: elementRef,
  name: "Elements",
  tier: "core",
  requires: ["project", "animation"],
  commands: elementCommands,
  mcpTools: elementMcpTools,
  setup(ctx) {
    const { points, log, onDispose } = ctx;
    ctx.contribute(keyTargets, elementKeys(ctx));
    const api = createElementApi(points, log);
    onDispose(api.dispose);
    return { api };
  },
});
