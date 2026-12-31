import { defineModule } from "@/core";
import { inspectorSections } from "@/modules/inspector";
import { motionRef } from "@/modules/motion";
import { projectRef } from "@/modules/project";
import { addAnimation, changeAnimation, removeAnimations } from "./kinetic.commands";
import { kineticMcpTools } from "./kinetic.mcp";
import { textAnimationPresets } from "./kinetic.points";
import { kineticRef } from "./kinetic.ref";
import { createKineticApi } from "./kinetic.registry";
import { edgePresets } from "./presets/edges";
import { loopPresets } from "./presets/loops";
import { kineticSection } from "./ui";

/** Text animations: the `textAnimationPresets` point, the built-in presets, the commands and the section of the Animation tab. */
export const kineticModule = defineModule({
  ref: kineticRef,
  name: "Text animations",
  tier: "feature",
  requires: [
    "project",
    "element",
    "fonts",
    "text",
    "motion",
    "keyframe",
    "inspector",
    "preview",
    "timeline",
  ],
  commands: [addAnimation, changeAnimation, removeAnimations],
  mcpTools: kineticMcpTools,
  setup({ contribute, points, require }) {
    contribute(textAnimationPresets, ...edgePresets, ...loopPresets);
    contribute(inspectorSections, kineticSection);
    return { api: createKineticApi(points, require(projectRef), require(motionRef)) };
  },
});
