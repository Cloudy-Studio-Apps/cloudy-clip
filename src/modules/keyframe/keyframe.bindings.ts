/** The app's keybindings of this module: K, and the shortcuts of `KEY_ACTIONS` that work without the panel's keyboard. */
import type { StoreApi } from "zustand";
import {
  LOCAL_ACTOR,
  type Keybinding,
  type KeybindingAction,
  type ModuleContext,
  type TimelineScopeName,
} from "@/core";
import { animationRef } from "@/modules/animation";
import { previewRef, seek } from "@/modules/preview";
import { projectRef } from "@/modules/project";
import { timelineRef } from "@/modules/timeline";
import { KEY_ACTIONS } from "./keyframe.actions";
import type { KeyActionSpec } from "./keyframe.actions.types";
import { easeKeys } from "./keyframe.ease.commands";
import type { KeyframeViewState, KeyJump, KeySides } from "./keyframe.types";
import { toggleMode } from "./keyframe.view.commands";
import { listedTimes, neighborTime } from "./logic/neighbor";
import { keysInScope, listedOwners } from "./logic/scope";

/** `scopes` are those of the timelines that have the panel: on any other page only K does something. */
export function keyframeBindings(
  ctx: ModuleContext,
  view: StoreApi<KeyframeViewState>,
  scopes: readonly TimelineScopeName[],
): Keybinding[] {
  const { store: project, view: compositions } = ctx.require(projectRef);
  const animation = ctx.require(animationRef);
  const panelScope = (): TimelineScopeName | null => {
    const scope = ctx.require(timelineRef).activeScope();
    return scope && scopes.includes(scope) ? scope : null;
  };

  // The selection is shared with Edit, so on the Sound page only the selected keys of sound.
  const easeSelected = (side: KeySides): KeybindingAction | null => {
    const { mode, selection } = view.getState();
    const scope = panelScope();
    if (!scope || mode === "normal") return null;
    const state = project.getState();
    const keys = keysInScope(state, (id) => animation.owner(state, id), selection, scope);
    return keys.length === 0 ? null : { command: easeKeys.id, input: { keys, side } };
  };

  // Over the rows the panel lists; while it is closed, over the selected clips'.
  const jump = (dir: KeyJump): KeybindingAction | null => {
    const { mode, scope } = view.getState();
    const timelineScope = panelScope();
    if (!timelineScope) return null;
    const rows = listedOwners({
      state: project.getState(),
      animation,
      scope: mode === "normal" ? "selected" : scope,
      selection: ctx.require(timelineRef).view.getState().selection,
      open: compositions.openFor(LOCAL_ACTOR) ?? undefined,
      timelineScope,
    });
    const from = ctx.require(previewRef).playback.getTime();
    const time = neighborTime(listedTimes(rows), from, dir);
    return time === undefined ? null : { command: seek.id, input: { time } };
  };

  const actions: readonly KeyActionSpec[] = Object.values(KEY_ACTIONS);
  return [
    {
      id: "keyframe.toggle-mode",
      key: "k",
      resolve: () => ({ command: toggleMode.id, input: {} }),
    },
    ...actions.flatMap(({ id, shortcuts = [], eases, jumps }) => {
      const resolve = eases ? () => easeSelected(eases) : jumps ? () => jump(jumps) : undefined;
      return resolve ? shortcuts.map((keys, i) => ({ ...keys, id: `${id}.${i}`, resolve })) : [];
    }),
  ];
}
