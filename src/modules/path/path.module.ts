import { defineModule } from "@/core";
import { sharedGroups } from "@/modules/element";
import { propertyControls } from "@/modules/inspector";
import { librarySections } from "@/modules/media";
import { previewOverlays } from "@/modules/preview";
import { clipActions } from "@/modules/timeline";
import { createPath, removePaths, updatePath } from "./path.commands";
import { attachPath, detachPath } from "./path.follow.commands";
import { followGroup } from "./path.group";
import { pathMcpTools } from "./path.mcp";
import { pathRef } from "./path.ref";
import { markPath, unmarkPath } from "./path.mark.commands";
import { setTrip, spacePath } from "./path.trip.commands";
import { createPathUi } from "./path.store";
import { PathBadge, PathDrawing, PathOverlay, PathPicker, PathsSection } from "./ui";

/** Motion paths: curves drawn on the frame that picture clips follow over time. */
export const pathModule = defineModule({
  ref: pathRef,
  name: "Paths",
  tier: "feature",
  requires: ["project", "animation", "element", "preview", "inspector", "media", "timeline"],
  commands: [
    createPath,
    updatePath,
    removePaths,
    attachPath,
    detachPath,
    setTrip,
    markPath,
    unmarkPath,
    spacePath,
  ],
  mcpTools: pathMcpTools,
  setup(ctx) {
    const ui = createPathUi();
    ctx.contribute(sharedGroups, followGroup);
    ctx.contribute(propertyControls, { id: "path-picker", for: "command", component: PathPicker });
    ctx.contribute(librarySections, { id: "path.section", component: PathsSection });
    ctx.contribute(previewOverlays, { id: "path.overlay", component: PathOverlay });
    ctx.contribute(previewOverlays, { id: "path.drawing", component: PathDrawing });
    ctx.contribute(clipActions, { id: "path.badge", badge: PathBadge });
    return { api: { ui } };
  },
});
