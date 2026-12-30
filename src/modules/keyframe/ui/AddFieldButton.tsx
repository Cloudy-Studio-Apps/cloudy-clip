import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { useKernel, useModule } from "@/core";
import type { KeyField, KeyOwner } from "@/modules/animation";
import { previewRef } from "@/modules/preview";
import { MenuList, Popover, ToolbarButton } from "@/ui";
import { setKeys } from "../keyframe.edit.commands";
import { keyframeRef } from "../keyframe.ref";
import { addable, isAddable } from "../logic/add";
import { rowId } from "../logic/picking";

interface AddFieldProps {
  owner: KeyOwner;
  /** The field got its first key: its row is `id`. */
  onAdded(id: string): void;
  onClose(): void;
}

/** The menu itself, so it is only built while open. */
function AddFieldMenu({ owner, onAdded, onClose }: AddFieldProps) {
  const { bus } = useKernel();
  const { playback } = useModule(previewRef);
  const { view } = useModule(keyframeRef);

  const add = async ({ path }: KeyField) => {
    const at = playback.getTime();
    const result = await bus.run(setKeys, { ownerId: owner.id, paths: [path], at });
    if (!result.ok) return;
    const keyId = result.value.keys[path]!;
    const row = rowId(owner.id, path);
    view.setState((s) => ({
      selection: [{ ownerId: owner.id, path, keyId }],
      primary: row,
      folded: s.folded.filter((id) => id !== owner.id),
    }));
    onAdded(row);
  };

  const items = addable(owner).map(({ section, fields }) => ({
    label: section,
    items: fields.map((field) => ({ label: field.label, onSelect: () => void add(field) })),
  }));
  return <MenuList items={items} onClose={onClose} />;
}

/** + Add on an owner's row: gives one of its still values its first key, at the playhead, and shows its row. */
export function AddFieldButton({ owner }: { owner: KeyOwner }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLSpanElement>(null);
  // In the next frame, when the row is drawn.
  const showRow = (id: string) =>
    requestAnimationFrame(() =>
      button.current
        ?.closest("[data-key-panel]")
        ?.querySelector(`[data-field-row="${CSS.escape(id)}"]`)
        ?.scrollIntoView({ block: "nearest" }),
    );
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger={
        <span ref={button} className="flex shrink-0">
          <ToolbarButton
            icon={<Plus />}
            title="Animate a value"
            className="!h-[18px] !gap-0.5 border border-border-strong !px-1 !text-primary"
            disabled={!owner.fields.some((field) => isAddable(owner, field))}
          >
            Add
          </ToolbarButton>
        </span>
      }
    >
      <AddFieldMenu owner={owner} onAdded={showRow} onClose={() => setOpen(false)} />
    </Popover>
  );
}
