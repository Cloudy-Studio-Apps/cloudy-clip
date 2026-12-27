import { defineModule } from "@/core";
import { inspectorSections } from "@/modules/inspector";
import { keyTargets } from "@/modules/animation";
import { clipActions, timelineRef } from "@/modules/timeline";
import { audioKeys } from "./audio.keys";
import { audioCommands } from "./audio.commands";
import { audioMcpTools } from "./audio.mcp";
import { audioMenu } from "./audio.menu";
import { audioRef } from "./audio.ref";
import { audioSections, FadeHandles, GainBadge } from "./ui";

/** How a clip sounds: commands, tools and the inspector's Audio tab. */
export const audioModule = defineModule({
  ref: audioRef,
  name: "Audio",
  tier: "feature",
  requires: ["project", "animation", "inspector", "preview", "timeline", "keyframe"],
  commands: audioCommands,
  mcpTools: audioMcpTools,
  setup(ctx) {
    const { contribute } = ctx;
    contribute(inspectorSections, ...audioSections);
    contribute(keyTargets, audioKeys);
    contribute(clipActions, audioMenu(ctx, ctx.require(timelineRef).view));
    contribute(clipActions, { id: "audio.fades", scopes: ["all", "sound"], badge: FadeHandles });
    contribute(clipActions, { id: "audio.gainBadge", scopes: ["sound"], badge: GainBadge });
    return { api: {} };
  },
});
