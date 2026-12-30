import { Check, ClipboardPaste, Trash2 } from "lucide-react";
import { createElement, useMemo } from "react";
import { LOCAL_ACTOR, useKernel, useModule } from "@/core";
import { previewRef } from "@/modules/preview";
import type { MenuItem } from "@/ui";
import { KEY_ACTIONS } from "../keyframe.actions";
import { setLoop } from "../keyframe.ease.commands";
import { clearKeys } from "../keyframe.commands";
import { pasteKeys } from "../keyframe.clipboard.commands";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import type { PanelActions, ShownKeyAction } from "../keyframe.actions.types";
import type { KeyMenus } from "../keyframe.types";
import { actionShortcut } from "../logic/format";
import { selectedSegments } from "../logic/segments";
import { CurveTiles } from "./CurveTiles";
import { useCurrentOwnerOf } from "./owner.hook";
import { SideTiles } from "./SideTiles";

const OUTSIDE = [
  { side: "before", label: "Before the first key" },
  { side: "after", label: "After the last key" },
] as const;

/** The context menus of the panel's keys and rows. Each entry runs a command through the bus. */
export function useKeyMenus(actions: PanelActions): KeyMenus {
  const { bus } = useKernel();
  const { playback } = useModule(previewRef);
  const { view, clipboard } = useModule(keyframeRef);
  const ownerOf = useCurrentOwnerOf();

  return useMemo(() => {
    const entry = (group: string, action: ShownKeyAction): MenuItem => ({
      group,
      label: action.label,
      icon: action.icon,
      shortcut: actionShortcut(action),
      onSelect: () => action.run(actions),
    });
    const curves: MenuItem = { label: "Curve between keys", content: createElement(CurveTiles) };
    const sides: MenuItem = {
      group: "sides",
      label: "Handles and Hold",
      content: createElement(SideTiles),
    };
    return {
      curves: () => [curves],
      selection: ({ clientX, clientY }) => [
        ...(view.getState().mode === "curves" ? [sides] : []),
        {
          ...entry("edit", KEY_ACTIONS.edit),
          onSelect: () => actions.edit({ x: clientX, y: clientY }),
        },
        entry("shape", KEY_ACTIONS.ease),
        entry("shape", KEY_ACTIONS.smooth),
        entry("shape", KEY_ACTIONS.reverse),
        entry("keys", KEY_ACTIONS.cut),
        entry("keys", KEY_ACTIONS.copy),
        entry("keys", KEY_ACTIONS.duplicate),
        { ...entry("keys", KEY_ACTIONS.remove), destructive: true },
        {
          label: curves.label,
          disabled: selectedSegments(ownerOf, view.getState().selection).length === 0,
          group: "curve",
          items: [curves],
        },
      ],
      handle: (off) => [
        {
          ...entry("handle", KEY_ACTIONS.remove),
          label: "Remove this handle",
          disabled: off,
          hint: off ? "It is off already. Drag the dot to pull it out" : undefined,
          destructive: true,
        },
      ],
      row: (owner, field) => {
        const track = owner.animation[field.path];
        const copied = clipboard.get(LOCAL_ACTOR)?.keys;
        const paste = async () => {
          const at = playback.getTime();
          const input = { at, ownerIds: [owner.id], path: field.path };
          const result = await bus.run(pasteKeys, input);
          if (result.ok) view.setState({ selection: result.value.keys });
        };
        // One field's copies, of this field's kind: what `keyframe.paste` takes with a `path`.
        const off = !copied
          ? "Copy some keys first"
          : copied.some((k) => k.path !== copied[0]!.path)
            ? "Copy the keys of one row to paste them here"
            : copied.some((k) => k.blend !== field.blend)
              ? "These keys are for another kind of value"
              : undefined;
        const loops = keyframeConfig.loops.filter(
          ({ id }) => id !== "offset" || field.blend === "number",
        );
        return [
          {
            label: "Paste keys here",
            group: "paste",
            icon: ClipboardPaste,
            disabled: off !== undefined,
            hint: off,
            onSelect: () => void paste(),
          },
          ...OUTSIDE.map(({ side, label }) => ({
            label,
            group: "outside",
            disabled: field.loops === false,
            hint: field.loops === false ? "Speed and volume lines can't repeat" : undefined,
            items: loops.map(({ id, label }) => ({
              label,
              icon: id === (track?.[side] ?? "hold") ? Check : undefined,
              onSelect: () =>
                void bus.run(setLoop, { ownerId: owner.id, path: field.path, [side]: id }),
            })),
          })),
          {
            label: "Remove animation",
            icon: Trash2,
            destructive: true,
            group: "remove",
            onSelect: () =>
              void bus.run(clearKeys, {
                ownerId: owner.id,
                paths: [field.path],
                at: playback.getTime(),
              }),
          },
        ];
      },
    };
  }, [bus, playback, actions, view, clipboard, ownerOf]);
}
