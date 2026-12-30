import { defineModule, keybindings, type ActorId, type TimelineScopeName } from "@/core";
import { animationRef } from "@/modules/animation";
import { previewOverlays } from "@/modules/preview";
import { followCompositionSwitch, projectRef } from "@/modules/project";
import { clipActions, timelineDocks, timelineTools } from "@/modules/timeline";
import { ClipBadge, KeyPanel, keyAction, ModeSwitch, MotionPath } from "./ui";
import { keyframeBindings } from "./keyframe.bindings";
import { keyframeCommands } from "./keyframe.commands";
import { createCurveList } from "./keyframe.curves";
import { fieldActions } from "@/modules/inspector";
import { keyframeMcpTools } from "./keyframe.mcp";
import { keyframeRef } from "./keyframe.ref";
import type { CopiedKeys, KeyframeClipboard } from "./keyframe.types";
import { createKeyframeView, pruneSelection } from "./keyframe.view.store";

/** Keys on the values of a clip, or of any other owner of keys: commands and tools to add, move and remove them. */
export const keyframeModule = defineModule({
  ref: keyframeRef,
  name: "Keyframes",
  tier: "feature",
  requires: ["project", "animation", "element", "preview", "inspector", "timeline"],
  commands: keyframeCommands,
  mcpTools: keyframeMcpTools,
  setup(ctx) {
    const view = createKeyframeView();
    const copied = new Map<ActorId, CopiedKeys>();
    const clipboard: KeyframeClipboard = {
      get: (actor) => copied.get(actor),
      set: (actor, keys) => void copied.set(actor, { ...keys, copiedAt: performance.now() }),
    };
    const document = ctx.require(projectRef);
    const project = document.store;
    const animation = ctx.require(animationRef);
    ctx.onDispose(
      project.subscribe((state) => {
        // Any change: an addon's owner may be stored anywhere in the project.
        if (view.getState().selection.length > 0) {
          pruneSelection(view, (id) => animation.owner(state, id));
        }
      }),
    );
    // The selected keys are always the open composition's: no shortcut edits one that isn't shown.
    ctx.onDispose(followCompositionSwitch(document, () => view.setState({ selection: [] })));
    ctx.contribute(fieldActions, keyAction);
    // Volume and pan keys are sound, so the mode switch, panel and badge also show on the Sound page.
    const scopes: TimelineScopeName[] = ["all", "sound"];
    ctx.contribute(timelineTools, { id: "keyframe.mode", order: 0, scopes, component: ModeSwitch });
    ctx.contribute(timelineDocks, { id: "keyframe.panel", scopes, component: KeyPanel });
    ctx.contribute(clipActions, { id: "keyframe.badge", scopes, badge: ClipBadge });
    ctx.contribute(previewOverlays, { id: "keyframe.motionPath", component: MotionPath });
    ctx.contribute(keybindings, ...keyframeBindings(ctx, view, scopes));
    return { api: { curves: createCurveList(ctx.points, ctx.log), view, clipboard } };
  },
});
