import {
  ArrowRightFromLine,
  ArrowRightToLine,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Diamond,
  FlipHorizontal2,
  FoldHorizontal,
  Pencil,
  ScanSearch,
  Scissors,
  Spline,
  Trash2,
} from "lucide-react";
import { timelineConfig } from "@/modules/timeline";
import type { KeyActionSpec, PanelActions } from "./keyframe.actions.types";
import type { KeyJump, KeySides } from "./keyframe.types";

/** What the easing actions share: the sides, said once for the button and for the app's keybinding. */
const easing = (eases: KeySides) => ({
  needs: "selection" as const,
  eases,
  run: (actions: PanelActions) => actions.easeKeys(eases),
});

/** What the two jumps share: the way, said once for the button and for the app's keybinding. */
const jumping = (jumps: KeyJump) => ({
  needs: "rows" as const,
  jumps,
  run: (actions: PanelActions) => actions.jump(jumps),
});

/** What the nudges share: Alt and an arrow, held to go on. */
const nudging = (key: "arrowleft" | "arrowright", frames: number, shift: boolean) => ({
  keyboardOnly: true as const,
  shortcuts: [{ key, alt: true, shift }],
  repeats: true as const,
  needs: "selection" as const,
  run: (actions: PanelActions) => actions.nudge(frames),
});
const { frames, shiftFrames } = timelineConfig.step;

/**
 * Every action on the panel's keys, once: the toolbar, the menu, the tooltips, the panel's keyboard
 * and the app's keybindings are made from it.
 */
export const KEY_ACTIONS = {
  previous: {
    id: "keyframe.previous",
    label: "Previous key",
    hint: "Previous key of the listed rows",
    icon: ChevronLeft,
    shortcuts: [{ key: "j", shift: true }],
    ...jumping("prev"),
  },
  add: {
    id: "keyframe.add",
    label: "Add key",
    hint: "Add a key at the playhead on the selected keys' row, or on the highlighted one",
    icon: Diamond,
    needs: "rows",
    run: (actions) => actions.add(),
  },
  next: {
    id: "keyframe.next",
    label: "Next key",
    hint: "Next key of the listed rows",
    icon: ChevronRight,
    shortcuts: [{ key: "k", shift: true }],
    ...jumping("next"),
  },
  smooth: {
    id: "keyframe.smooth",
    label: "Smooth",
    hint: "Turn the selected keys' linear segments into curves with handles, and keep the handles on both sides of each key in line",
    icon: Spline,
    needs: "selection",
    view: "curves",
    run: (actions) => actions.smooth(),
  },
  ease: {
    id: "keyframe.ease",
    label: "Ease",
    hint: "Slow down into and out of the selected keys",
    icon: FoldHorizontal,
    shortcuts: [{ key: "f9" }],
    ...easing("both"),
  },
  easeInto: {
    id: "keyframe.ease-into",
    label: "Ease into key",
    hint: "The move slows down as it reaches the selected keys",
    icon: ArrowRightToLine,
    shortcuts: [{ key: "f9", shift: true }],
    ...easing("in"),
  },
  easeOutOf: {
    id: "keyframe.ease-out-of",
    label: "Ease out of key",
    hint: "The move starts slowly as it leaves the selected keys",
    icon: ArrowRightFromLine,
    shortcuts: [{ key: "f9", mod: true, shift: true }],
    ...easing("out"),
  },
  edit: {
    id: "keyframe.edit",
    label: "Edit time and value…",
    hint: "Type the time, value and curve of the selected keys",
    icon: Pencil,
    shortcuts: [{ key: "enter" }],
    needs: "selection",
    run: (actions) => actions.edit(),
  },
  cut: {
    id: "keyframe.cut",
    label: "Cut",
    hint: "Copy the selected keys and delete them",
    icon: Scissors,
    shortcuts: [{ key: "x", mod: true }],
    needs: "selection",
    run: (actions) => actions.cut(),
  },
  copy: {
    id: "keyframe.copy",
    label: "Copy",
    hint: "Copy the selected keys",
    icon: Copy,
    shortcuts: [{ key: "c", mod: true }],
    needs: "selection",
    run: (actions) => actions.copy(),
  },
  paste: {
    id: "keyframe.paste",
    label: "Paste",
    hint: "Paste the copied keys at the playhead, onto the selected clips or volume lines",
    icon: ClipboardPaste,
    shortcuts: [{ key: "v", mod: true }],
    run: (actions) => actions.paste(),
  },
  duplicate: {
    id: "keyframe.duplicate",
    label: "Duplicate",
    hint: "Copy the selected keys to the playhead, on their own rows",
    icon: CopyPlus,
    shortcuts: [{ key: "d", mod: true }],
    needs: "selection",
    run: (actions) => actions.duplicate(),
  },
  remove: {
    id: "keyframe.remove",
    label: "Delete",
    hint: "Take off the picked handle, or delete the selected keys",
    icon: Trash2,
    shortcuts: [{ key: "delete" }, { key: "backspace" }],
    needs: "selection",
    run: (actions) => actions.remove(),
  },
  reverse: {
    id: "keyframe.reverse",
    label: "Reverse keys",
    hint: "Flip the selected keys around their middle",
    icon: FlipHorizontal2,
    needs: "selection",
    run: (actions) => actions.reverse(),
  },
  selectAll: {
    id: "keyframe.select-all",
    label: "Select all",
    keyboardOnly: true,
    shortcuts: [{ key: "a", mod: true }],
    needs: "rows",
    run: (actions) => actions.selectAll(),
  },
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
  fit: {
    id: "keyframe.fit",
    label: "Fit",
    hint: "Zoom the timeline to the listed clips",
    icon: ScanSearch,
    needs: "listed",
    run: (actions) => actions.fit(),
  },
} satisfies Record<string, KeyActionSpec>;
