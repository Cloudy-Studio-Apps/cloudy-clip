import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { notify, useModule } from "@/core";
import type { MenuItem, MenuPoint } from "@/ui";
import { keyframeRef } from "../keyframe.ref";
import type { ListedCurve, ScreenPoint } from "../keyframe.types";

/** The right-click menu of a saved curve, and where its Rename box is open, null while it is closed. */
export function useSavedMenu(curve: ListedCurve) {
  const { curves } = useModule(keyframeRef);
  const [renaming, setRenaming] = useState<ScreenPoint | null>(null);

  const remove = () => {
    const saved = curves.list().filter(({ source }) => source === "saved");
    const index = saved.findIndex(({ id }) => id === curve.id);
    curves.remove(curve.id);
    notify("info", `Deleted "${curve.label}"`, {
      label: "Undo",
      run: () => curves.restore(curve, index),
    });
  };

  const items = ({ clientX, clientY }: MenuPoint): readonly MenuItem[] => [
    { label: "Rename", icon: Pencil, onSelect: () => setRenaming({ x: clientX, y: clientY }) },
    { label: "Delete", icon: Trash2, destructive: true, onSelect: remove },
  ];

  return {
    items,
    renaming,
    close: () => setRenaming(null),
    rename: (name: string) => curves.rename(curve.id, name),
  };
}
