import { createOwners, defineModule } from "@/core";
import { sharedGroups } from "@/modules/element";
import { previewOverlays } from "@/modules/preview";
import { clipActions, timelineRef } from "@/modules/timeline";
import { compositeGroup } from "./transform.composite.group";
import { transformCommands } from "./transform.commands";
import { transformGroup } from "./transform.group";
import { transformMcpTools } from "./transform.mcp";
import { transformMenu } from "./transform.menu";
import { transformRef } from "./transform.ref";
import { FlatNote, TransformOverlay } from "./ui";

/**
 * Placing pictures in the frame: the `transform` shared group (edited with `element.setProps`),
 * `transform.reset` (MCP `transform_reset`) and the canvas tools (select a picture in the
 * preview, then move, scale or rotate it).
 */
export const transformModule = defineModule({
  ref: transformRef,
  name: "Transform",
  tier: "feature",
  requires: ["project", "element", "media", "fonts", "preview", "timeline", "pages"],
  commands: transformCommands,
  mcpTools: transformMcpTools,
  setup(ctx) {
    const { contribute } = ctx;
    contribute(sharedGroups, transformGroup);
    contribute(sharedGroups, compositeGroup);
    contribute(clipActions, transformMenu(ctx, ctx.require(timelineRef).view));
    contribute(previewOverlays, { id: "transform.overlay", component: TransformOverlay });
    contribute(previewOverlays, { id: "transform.flat", component: FlatNote });
    const hiding = createOwners();
    const taking = createOwners();
    return {
      api: {
        boxHidden: hiding.store,
        hideBox: hiding.set,
        canvasTaken: taking.store,
        takeCanvas: taking.set,
      },
    };
  },
});
