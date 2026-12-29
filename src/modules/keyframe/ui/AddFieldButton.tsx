import { Plus } from "lucide-react";
import { useState } from "react";
import { useKernel, useModule } from "@/core";
import type { KeyField, KeyOwner } from "@/modules/animation";
import { previewRef } from "@/modules/preview";
import { MenuList, Popover, ToolbarButton } from "@/ui";
import { setKeys } from "../keyframe.edit.commands";
import { keyframeRef } from "../keyframe.ref";
import { addable, isAddable } from "../logic/add";

interface AddFieldProps {
  owner: KeyOwner;
  onClose(): void;
}

/** The menu itself, so it is only built while open. */
function AddFieldMenu({ owner, onClose }: AddFieldProps) {
  const { bus } = useKernel();
  const { playback } = useModule(previewRef);
  const { view } = useModule(keyframeRef);

  const add = async ({ path }: KeyField) => {
    const at = playback.getTime();
    const result = await bus.run(setKeys, { ownerId: owner.id, paths: [path], at });
    if (!result.ok) return;
    const keyId = result.value.keys[path]!;
    view.setState((s) => ({
      selection: [{ ownerId: owner.id, path, keyId }],
      primary: `${owner.id}:${path}`,
      folded: s.folded.filter((id) => id !== owner.id),
    }));
  };

  const items = addable(owner).map(({ section, fields }) => ({
    label: section,
    items: fields.map((field) => ({ label: field.label, onSelect: () => void add(field) })),
  }));
  return <MenuList items={items} onClose={onClose} />;
}

/** + Add on an owner's row: gives one of its still values its first key, at the playhead. */
export function AddFieldButton({ owner }: { owner: KeyOwner }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger={
        <ToolbarButton
          icon={<Plus />}
          title="Animate a value"
          className="h-5 gap-0.5 px-1"
          disabled={!owner.fields.some((field) => isAddable(owner, field))}
        >
          Add
        </ToolbarButton>
      }
    >
      <AddFieldMenu owner={owner} onClose={() => setOpen(false)} />
    </Popover>
  );
}
