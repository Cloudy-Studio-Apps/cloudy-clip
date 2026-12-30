import { defineModule } from "@/core";
import { elementRef } from "@/modules/element";
import { motionCommands } from "./motion.commands";
import { motionMcpTools } from "./motion.mcp";
import { motionPresets } from "./motion.points";
import { motionRef } from "./motion.ref";
import { createMotionApi } from "./motion.registry";
import { loopPresets } from "./presets/loops";
import { movePresets } from "./presets/moves";

/** In, Out and Loop: the `motionPresets` point, the built-in moves, `motion.set` and `motion.stagger`. */
export const motionModule = defineModule({
  ref: motionRef,
  name: "Motion",
  tier: "feature",
  requires: ["project", "animation", "element", "keyframe"],
  commands: motionCommands,
  mcpTools: motionMcpTools,
  setup({ contribute, points, require }) {
    contribute(motionPresets, ...movePresets, ...loopPresets);
    return { api: createMotionApi(points, require(elementRef)) };
  },
});
