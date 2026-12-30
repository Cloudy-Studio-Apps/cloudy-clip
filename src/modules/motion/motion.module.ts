import { Sparkles } from "lucide-react";
import { defineModule, pagesRef } from "@/core";
import { elementRef } from "@/modules/element";
import { inspectorSections, inspectorTabs, propertyControls } from "@/modules/inspector";
import { previewRef } from "@/modules/preview";
import { followCompositionSwitch, projectRef } from "@/modules/project";
import { partRun } from "./logic/run";
import { motionCommands } from "./motion.commands";
import { motionMcpTools } from "./motion.mcp";
import { createPartPlayer } from "./motion.play";
import { motionPresets } from "./motion.points";
import { motionRef } from "./motion.ref";
import { createMotionApi } from "./motion.registry";
import { createMotionView } from "./motion.view.store";
import { loopPresets } from "./presets/loops";
import { movePresets } from "./presets/moves";
import { DirectionControl, motionSection } from "./ui";

/** In, Out and Loop: the `motionPresets` point, the built-in moves, `motion.set`, `motion.stagger` and the Animation tab. */
export const motionModule = defineModule({
  ref: motionRef,
  name: "Motion",
  tier: "feature",
  requires: [
    "project",
    "animation",
    "element",
    "fonts",
    "media",
    "preview",
    "timeline",
    "inspector",
    "keyframe",
  ],
  commands: motionCommands,
  mcpTools: motionMcpTools,
  setup({ contribute, onDispose, points, require }) {
    const presets = createMotionApi(points, require(elementRef));
    const project = require(projectRef);
    const player = createPartPlayer(require(previewRef).playback);
    onDispose(player.stop);
    onDispose(require(pagesRef).store.subscribe(player.stop));
    onDispose(followCompositionSwitch(project, player.stop));
    contribute(motionPresets, ...movePresets, ...loopPresets);
    contribute(inspectorTabs, {
      id: "motion",
      label: "Animation",
      icon: Sparkles,
      order: 110,
    });
    contribute(inspectorSections, motionSection(presets.supported));
    contribute(propertyControls, {
      id: "motion-direction",
      for: "field",
      component: DirectionControl,
    });
    return {
      api: {
        ...presets,
        view: createMotionView(),
        playPart(clipIds, part, asked = false) {
          const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          if (calm && !asked) return;
          const state = project.store.getState();
          const run = partRun(
            state,
            clipIds.flatMap((id) => state.clips[id] ?? []),
            part,
          );
          if (run) player.play(run);
        },
      },
    };
  },
});
