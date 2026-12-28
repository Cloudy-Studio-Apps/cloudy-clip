import { SquareDashed } from "lucide-react";
import { defineModule } from "@/core";
import { inspectorSections, inspectorTabs } from "@/modules/inspector";
import { keyTargets } from "@/modules/animation";
import { pathRef } from "@/modules/path";
import { previewOverlays } from "@/modules/preview";
import { timelineTrackControls } from "@/modules/timeline";
import { addMask, removeMasks, reorderMask, updateMask } from "./mask.commands";
import { setMatte } from "./mask.matte.commands";
import { maskKeys } from "./mask.keys";
import { maskMcpTools } from "./mask.mcp";
import { animatePoint } from "./mask.point.command";
import { convertMask, setPoints } from "./mask.points.commands";
import { maskRef } from "./mask.ref";
import { createMaskUi, holdOverBar } from "./mask.store";
import { MaskDrawing, MaskOverlay, MatteBadge, maskSections } from "./ui";

/** Masks on picture clips and track mattes. */
export const maskModule = defineModule({
  ref: maskRef,
  name: "Masks",
  tier: "feature",
  requires: [
    "project",
    "animation",
    "element",
    "preview",
    "keyframe",
    "inspector",
    "timeline",
    "transform",
    "path",
  ],
  commands: [
    addMask,
    updateMask,
    removeMasks,
    reorderMask,
    setMatte,
    setPoints,
    animatePoint,
    convertMask,
  ],
  mcpTools: maskMcpTools,
  setup(ctx) {
    const ui = createMaskUi();
    ctx.onDispose(holdOverBar(ui, ctx.require(pathRef)));
    ctx.contribute(keyTargets, maskKeys);
    ctx.contribute(inspectorTabs, { id: "mask", label: "Mask", icon: SquareDashed, order: 150 });
    ctx.contribute(inspectorSections, ...maskSections);
    ctx.contribute(previewOverlays, { id: "mask.overlay", component: MaskOverlay });
    ctx.contribute(previewOverlays, { id: "mask.drawing", component: MaskDrawing });
    ctx.contribute(timelineTrackControls, {
      id: "mask.matteBadge",
      order: 100,
      component: MatteBadge,
    });
    return { api: { ui } };
  },
});
