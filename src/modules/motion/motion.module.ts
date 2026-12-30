import { Sparkles } from "lucide-react";
import { defineModule, pagesRef } from "@/core";
import { animationRef } from "@/modules/animation";
import { elementRef } from "@/modules/element";
import { inspectorSections, inspectorTabs, propertyControls } from "@/modules/inspector";
import { mediaRef } from "@/modules/media";
import { clipMixes, previewOverlays, previewRef } from "@/modules/preview";
import { followCompositionSwitch, projectRef } from "@/modules/project";
import { clipActions } from "@/modules/timeline";
import { createConverter } from "./logic/convert";
import { clipName } from "./logic/names";
import { partRun } from "./logic/run";
import { setMotion, staggerMotion } from "./motion.commands";
import { motionConfig } from "./motion.config";
import { convertMotion } from "./motion.convert.command";
import { motionMcpTools } from "./motion.mcp";
import { createClipMixes } from "./motion.mix";
import { pictureNow } from "./motion.picture";
import { createPartPlayer } from "./motion.play";
import { motionPresets } from "./motion.points";
import { builtInPresets } from "./motion.presets";
import { motionRef } from "./motion.ref";
import { createMotionApi } from "./motion.registry";
import { createMotionView } from "./motion.view.store";
import { DirectionControl, MotionMarks, motionSection, MotionTrail } from "./ui";

/** In, Out and Loop: the `motionPresets` point, the built-in presets, what redraws clips for them, the commands, the Animation tab, and what shows on the timeline and on the canvas. */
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
    "transform",
    "transition",
  ],
  commands: [setMotion, staggerMotion, convertMotion],
  mcpTools: motionMcpTools,
  setup({ contribute, onDispose, points, require }) {
    const presets = createMotionApi(points, require(elementRef));
    const project = require(projectRef);
    const elements = require(elementRef);
    const converter = createConverter(
      require(animationRef),
      presets.find,
      (state, clip) => pictureNow({ elements, media: require(mediaRef) }, state, clip),
      (state, clip) => clipName(elements, state, clip),
    );
    const player = createPartPlayer(require(previewRef).playback);
    onDispose(player.stop);
    onDispose(require(pagesRef).store.subscribe(player.stop));
    onDispose(followCompositionSwitch(project, player.stop));
    contribute(motionPresets, ...builtInPresets);
    contribute(clipMixes, ...createClipMixes(presets.find));
    contribute(inspectorTabs, {
      id: motionConfig.tab,
      label: "Animation",
      icon: Sparkles,
      order: 110,
    });
    contribute(clipActions, { id: "motion.marks", badge: MotionMarks });
    contribute(previewOverlays, { id: "motion.trail", component: MotionTrail });
    contribute(inspectorSections, motionSection(presets.supported));
    contribute(propertyControls, {
      id: motionConfig.directionControl,
      for: "field",
      component: DirectionControl,
    });
    return {
      api: {
        ...presets,
        ...converter,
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
