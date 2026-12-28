import {
  ArrowRightFromLine,
  ArrowRightToLine,
  ClipboardPaste,
  Copy,
  Diamond,
  FlipHorizontal2,
  FoldHorizontal,
  MousePointerSquareDashed,
  ScanSearch,
  Spline,
  Trash2,
} from "lucide-react";
import type { KeyActionSpec, PanelActions } from "./keyframe.actions.types";
import type { KeySides } from "./keyframe.types";

/** What the easing actions share: the sides, said once for the button and for the app's keybinding. */
const easing = (eases: KeySides) => ({
  needs: "selection" as const,
  eases,
  run: (actions: PanelActions) => actions.easeKeys(eases),
});

/**
 * Every action on the panel's keys, once: the toolbar, the menu, the tooltips, the panel's keyboard
 * and the app's keybindings are made from it.
 */
export const KEY_ACTIONS = {
  add: {
    id: "keyframe.add",
    label: "Add key at playhead",
    hint: "Add a key at the playhead on the highlighted row",
    icon: Diamond,
    needs: "rows",
    run: (actions) => actions.add(),
  },
  smooth: {
    id: "keyframe.smooth",
    label: "Smooth handles",
    hint: "Turn the selected keys' linear segments into curves with handles, and keep the handles on both sides of each key in line",
    icon: Spline,
    needs: "selection",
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
  remove: {
    id: "keyframe.remove",
    label: "Delete",
    hint: "Delete the selected keys",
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
    label: "Select all keys",
    hint: "Select every key the panel lists",
    icon: MousePointerSquareDashed,
    needs: "rows",
    run: (actions) => actions.selectAll(),
  },
  fit: {
    id: "keyframe.fit",
    label: "Fit",
    hint: "Zoom the timeline to the listed clips",
    icon: ScanSearch,
    needs: "rows",
    run: (actions) => actions.fit(),
  },
} satisfies Record<string, KeyActionSpec>;
