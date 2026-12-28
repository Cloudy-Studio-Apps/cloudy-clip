import { Check, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { useKernel, useModule } from "@/core";
import { previewRef } from "@/modules/preview";
import { EASE_PRESETS } from "@/modules/project";
import type { MenuItem } from "@/ui";
import { KEY_ACTIONS } from "../keyframe.actions";
import { setLoop } from "../keyframe.ease.commands";
import { clearKeys } from "../keyframe.commands";
import { keyframeRef } from "../keyframe.ref";
import type { KeyActionSpec, PanelActions } from "../keyframe.actions.types";
import type { KeyMenus } from "../keyframe.types";
import { actionShortcut } from "../logic/format";
import { selectedSegments } from "../logic/segments";
import { useCurrentOwnerOf } from "./owner.hook";

const AFTER = [
  { id: "hold", label: "Hold" },
  { id: "loop", label: "Loop" },
  { id: "pingpong", label: "Ping-pong" },
] as const;

/** The context menus of the panel's keys and rows. Each entry runs a command through the bus. */
export function useKeyMenus(actions: PanelActions): KeyMenus {
  const { bus } = useKernel();
  const { playback } = useModule(previewRef);
  const { view } = useModule(keyframeRef);
  const ownerOf = useCurrentOwnerOf();

  return useMemo(() => {
    const entry = (action: KeyActionSpec): MenuItem => ({
      label: action.label,
      icon: action.icon,
      shortcut: actionShortcut(action),
      onSelect: () => action.run(actions),
    });
    return {
      selection: () => [
        entry(KEY_ACTIONS.reverse),
        entry(KEY_ACTIONS.copy),
        { ...entry(KEY_ACTIONS.remove), destructive: true },
        {
          label: "Curve between keys",
          disabled: selectedSegments(ownerOf, view.getState().selection).length === 0,
          group: "curve",
          items: EASE_PRESETS.map((preset) => ({
            label: preset.label,
            onSelect: () => actions.ease(preset.id),
          })),
        },
      ],
      row: (owner, field) => {
        const current = owner.animation[field.path]?.after ?? "hold";
        const items: MenuItem[] = [];
        // A field that can't loop (speed) has nothing to choose after its last key.
        if (field.loops !== false) {
          items.push({
            label: "After the last key",
            items: AFTER.map(({ id, label }) => ({
              label,
              icon: id === current ? Check : undefined,
              onSelect: () =>
                void bus.run(setLoop, { ownerId: owner.id, path: field.path, after: id }),
            })),
          });
        }
        items.push({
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
        });
        return items;
      },
    };
  }, [bus, playback, actions, view, ownerOf]);
}
