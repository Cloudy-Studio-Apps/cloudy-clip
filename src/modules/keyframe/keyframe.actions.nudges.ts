// The nudges of the selected keys, part of `KEY_ACTIONS`: Alt and an arrow, held to go on.
import { timelineConfig } from "@/modules/timeline";
import type { KeyActionSpec, PanelActions } from "./keyframe.actions.types";

const { frames, shiftFrames } = timelineConfig.step;

/** Sideways moves keys in time; up and down changes their values, which only Curves does. */
const nudging = (
  key: "arrowleft" | "arrowright" | "arrowup" | "arrowdown",
  by: number,
  shift: boolean,
) => {
  const upright = key === "arrowup" || key === "arrowdown";
  return {
    keyboardOnly: true as const,
    shortcuts: [{ key, alt: true, shift }],
    repeats: true as const,
    needs: "selection" as const,
    ...(upright && { view: "curves" as const }),
    run: (actions: PanelActions) => (upright ? actions.nudgeValue(by) : actions.nudge(by)),
  };
};

export const NUDGE_ACTIONS = {
  nudgeBack: {
    id: "keyframe.nudge-back",
    label: "Move a frame back",
    ...nudging("arrowleft", -frames, false),
  },
  nudgeForward: {
    id: "keyframe.nudge-forward",
    label: "Move a frame forward",
    ...nudging("arrowright", frames, false),
  },
  nudgeBackFar: {
    id: "keyframe.nudge-back-far",
    label: "Move further back",
    ...nudging("arrowleft", -shiftFrames, true),
  },
  nudgeForwardFar: {
    id: "keyframe.nudge-forward-far",
    label: "Move further forward",
    ...nudging("arrowright", shiftFrames, true),
  },
  nudgeUp: {
    id: "keyframe.nudge-up",
    label: "Raise the value a step",
    ...nudging("arrowup", frames, false),
  },
  nudgeDown: {
    id: "keyframe.nudge-down",
    label: "Lower the value a step",
    ...nudging("arrowdown", -frames, false),
  },
  nudgeUpFar: {
    id: "keyframe.nudge-up-far",
    label: "Raise the value further",
    ...nudging("arrowup", shiftFrames, true),
  },
  nudgeDownFar: {
    id: "keyframe.nudge-down-far",
    label: "Lower the value further",
    ...nudging("arrowdown", -shiftFrames, true),
  },
} satisfies Record<string, KeyActionSpec>;
