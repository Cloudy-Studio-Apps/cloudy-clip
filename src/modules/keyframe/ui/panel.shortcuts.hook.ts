import { useEffect } from "react";
import { LOCAL_ACTOR, matchKeybinding, useModule } from "@/core";
import { timelineRef, useOwnShortcut, useTimelineScope } from "@/modules/timeline";
import { inPopup } from "@/ui";
import { KEY_ACTIONS } from "../keyframe.actions";
import type { KeyActionSpec, PanelActions } from "../keyframe.actions.types";
import { keyframeRef } from "../keyframe.ref";
import type { PanelOwner } from "../keyframe.types";
import { metNeeds } from "../logic/scope";

const ACTIONS: readonly KeyActionSpec[] = Object.values(KEY_ACTIONS);

/** The panel's own shortcuts. Those that ease or jump are the app's: they work with the last press elsewhere too. */
const SHORTCUTS = ACTIONS.flatMap((action) =>
  action.eases || action.jumps ? [] : (action.shortcuts ?? []).map((keys) => ({ ...keys, action })),
);

/** The action a press means. Delete with a modifier held is still Delete: the canvas's takes it so, and would lose a mask. */
function actionOf(e: KeyboardEvent): KeyActionSpec | undefined {
  const bare = { key: e.key, ctrlKey: false, metaKey: false, shiftKey: false };
  return matchKeybinding(KEY_ACTIONS.remove.shortcuts, bare)
    ? KEY_ACTIONS.remove
    : matchKeybinding(SHORTCUTS, e)?.action;
}

/** Whether Enter is for what has the focus: a button, or an entry of an open menu. */
const pressesButton = (target: EventTarget | null) =>
  inPopup(target) || (target instanceof Element && target.closest("button, a") !== null);

/**
 * The panel's keyboard: while it has it (`focused`), every shortcut of `KEY_ACTIONS` is taken before the
 * app and the canvas see it, also when what it needs isn't there: with no key selected Delete, Ctrl+X
 * and Ctrl+D do nothing, and never reach the clips. Ctrl+V goes by what was copied last instead. Escape
 * lets go of the picked handle, and then of nothing else. An action of one `view` takes its shortcuts only there.
 */
export function usePanelShortcuts(rows: readonly PanelOwner[], actions: PanelActions): void {
  const { view, clipboard } = useModule(keyframeRef);
  const timeline = useModule(timelineRef);
  const scope = useTimelineScope();
  const isOwn = useOwnShortcut();

  useEffect(() => {
    // The last thing copied is what Ctrl+V pastes; only the editor's timeline pastes clips.
    const pastesKeys = () => {
      const keys = clipboard.get(LOCAL_ACTOR)?.copiedAt;
      if (keys === undefined) return false;
      return scope !== "all" || keys > (timeline.clipboard.get(LOCAL_ACTOR)?.copiedAt ?? 0);
    };

    const onKey = (e: KeyboardEvent) => {
      const action = actionOf(e);
      // The editor's panel stays mounted under a page with its own: only the one in view answers.
      if (!action || !isOwn(e, true)) return;
      const { focused, selection, mode } = view.getState();
      if (action.view && action.view !== mode) return;
      if (action === KEY_ACTIONS.paste ? !pastesKeys() : !focused) return;
      if (action === KEY_ACTIONS.edit && pressesButton(e.target)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat && !action.repeats) return;
      if (!action.needs || metNeeds(rows, selection)[action.needs]) action.run(actions);
    };
    const onEscape = (e: KeyboardEvent) => {
      // `cancelBubble`: an open menu took it, on `document` too.
      if (e.key !== "Escape" || e.cancelBubble || !isOwn(e) || !view.getState().handle) return;
      // The handle's own Escape: the canvas, which listens on `window`, keeps its mask.
      e.stopPropagation();
      view.setState({ handle: null });
    };
    // Listened for anew at each press, so it hears it after a drag and every menu, however late they opened.
    const onBefore = () => {
      document.removeEventListener("keydown", onEscape);
      document.addEventListener("keydown", onEscape);
    };
    window.addEventListener("keydown", onBefore, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onBefore, true);
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("keydown", onEscape);
    };
  }, [view, clipboard, timeline, scope, isOwn, rows, actions]);
}
