import { defineModule } from "@/core";
import { sharedGroups } from "@/modules/element";
import { propertyControls } from "@/modules/inspector";
import { previewOverlays } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { clipStrips, timelineRef, timelineSnapTargets, timelineTools } from "@/modules/timeline";
import { canvasMoves } from "@/modules/transform";
import { tripTimes } from "./logic/bar";
import { createPath, removePaths, updatePath } from "./path.commands";
import { pathConfig } from "./path.config";
import { attachPath, detachPath } from "./path.follow.commands";
import { followGroup } from "./path.group";
import { pathMcpTools } from "./path.mcp";
import { pathRef } from "./path.ref";
import { markPath, unmarkPath } from "./path.mark.commands";
import { createPathApi, keepBarSelection } from "./path.store";
import { retimePath, setTrip, spacePath } from "./path.trip.commands";
import { alongMove, PathBar, PathDrawing, PathOverlay, PathPicker, PathTool } from "./ui";

/** Motion paths: curves drawn on the frame that picture clips follow over time. */
export const pathModule = defineModule({
  ref: pathRef,
  name: "Paths",
  tier: "feature",
  requires: [
    "project",
    "animation",
    "element",
    "keyframe",
    "preview",
    "inspector",
    "timeline",
    "transform",
  ],
  commands: [
    createPath,
    updatePath,
    removePaths,
    attachPath,
    detachPath,
    setTrip,
    retimePath,
    markPath,
    unmarkPath,
    spacePath,
  ],
  mcpTools: pathMcpTools,
  setup(ctx) {
    const timeline = ctx.require(timelineRef);
    const project = ctx.require(projectRef);
    const api = createPathApi(timeline, project);
    ctx.onDispose(keepBarSelection(api, timeline, project));
    ctx.contribute(sharedGroups, followGroup);
    ctx.contribute(propertyControls, { id: "path-picker", for: "command", component: PathPicker });
    ctx.contribute(previewOverlays, { id: "path.overlay", component: PathOverlay });
    ctx.contribute(previewOverlays, { id: "path.drawing", component: PathDrawing });
    ctx.contribute(canvasMoves, alongMove(ctx));
    ctx.contribute(clipStrips, {
      id: "path.bar",
      order: pathConfig.bar.order,
      height: pathConfig.bar.height,
      appliesTo: (clip) => Boolean(clip.follow?.pathId),
      component: PathBar,
    });
    ctx.contribute(timelineTools, {
      id: "path.tool",
      order: pathConfig.tool.order,
      component: PathTool,
    });
    ctx.contribute(timelineSnapTargets, { id: "path.trips", times: tripTimes });
    return { api };
  },
});
