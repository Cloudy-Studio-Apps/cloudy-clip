import { defineModule } from "@/core";
import { motionRef } from "@/modules/motion";
import { projectRef } from "@/modules/project";
import { addAnimation, changeAnimation, removeAnimations } from "./kinetic.commands";
import { kineticMcpTools } from "./kinetic.mcp";
import { textAnimationPresets } from "./kinetic.points";
import { kineticRef } from "./kinetic.ref";
import { createKineticApi } from "./kinetic.registry";
import { edgePresets } from "./presets/edges";
import { loopPresets } from "./presets/loops";

/** Text animations: the `textAnimationPresets` point, the built-in presets and the commands. */
export const kineticModule = defineModule({
  ref: kineticRef,
  name: "Text animations",
  tier: "feature",
  requires: ["project", "text", "motion", "keyframe"],
  commands: [addAnimation, changeAnimation, removeAnimations],
  mcpTools: kineticMcpTools,
  setup({ contribute, points, require }) {
    contribute(textAnimationPresets, ...edgePresets, ...loopPresets);
    return { api: createKineticApi(points, require(projectRef), require(motionRef)) };
  },
});
