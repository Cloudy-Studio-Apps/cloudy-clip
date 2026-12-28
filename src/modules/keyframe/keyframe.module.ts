import { defineModule, keybindings, type ActorId, type TimelineScopeName } from "@/core";
import { animationRef } from "@/modules/animation";
import { previewOverlays } from "@/modules/preview";
import { followCompositionSwitch, projectRef } from "@/modules/project";
import { clipActions, timelineDocks, timelineRef, timelineTools } from "@/modules/timeline";
import { ClipBadge, KeyPanel, keyAction, ModeSwitch, MotionPath } from "./ui";
import { KEY_ACTIONS } from "./keyframe.actions";
import { easeKeys } from "./keyframe.ease.commands";
import { keyframeCommands } from "./keyframe.commands";
import { fieldActions } from "@/modules/inspector";
import { keysInScope } from "./logic/scope";
import { keyframeMcpTools } from "./keyframe.mcp";
import { keyframeRef } from "./keyframe.ref";
import type { KeyActionSpec } from "./keyframe.actions.types";
import type { CopiedKeys, KeyframeClipboard, KeySides } from "./keyframe.types";
import { toggleMode } from "./keyframe.view.commands";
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
    const ownerOf = (id: string) => animation.owner(project.getState(), id);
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
    ctx.contribute(keybindings, {
      id: "keyframe.toggle-mode",
      key: "k",
      resolve: () => ({ command: toggleMode.id, input: {} }),
    });
    // Only on a page whose timeline has the panel, where the keys show. The selection is shared with
    // Edit, so on the Sound page only the selected keys of sound.
    const easeSelected = (side: KeySides) => () => {
      const { mode, selection } = view.getState();
      const scope = ctx.require(timelineRef).activeScope();
      if (!scope || !scopes.includes(scope)) return null;
      const keys = keysInScope(project.getState(), ownerOf, selection, scope);
      return mode === "normal" || keys.length === 0
        ? null
        : { command: easeKeys.id, input: { keys, side } };
    };
    const actions: readonly KeyActionSpec[] = Object.values(KEY_ACTIONS);
    for (const { id, shortcuts = [], eases } of actions) {
      if (!eases) continue;
      const resolve = easeSelected(eases);
      ctx.contribute(
        keybindings,
        ...shortcuts.map((shortcut, i) => ({ ...shortcut, id: `${id}.${i}`, resolve })),
      );
    }
    return { api: { view, clipboard } };
  },
});
