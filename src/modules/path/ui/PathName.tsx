import { useEffect, useRef } from "react";
import { useKernel, useModule } from "@/core";
import { FieldRow } from "@/modules/inspector";
import { projectRef, type PathId } from "@/modules/project";
import { updatePath } from "../path.commands";

/**
 * The name of a path, saved on Enter, on leaving the box, and when the box goes while typing (a clip
 * off this path was selected); Escape puts the saved name back.
 */
export function PathName({ pathId, name }: { pathId: PathId; name: string }) {
  const { bus } = useKernel();
  const project = useModule(projectRef).store.api;
  const input = useRef<HTMLInputElement>(null);
  /** What was typed and isn't saved yet. */
  const typed = useRef<string | null>(null);

  const save = () => {
    const next = typed.current?.trim();
    typed.current = null;
    const path = project.getState().paths?.[pathId];
    if (path && next && next !== path.name) void bus.run(updatePath, { pathId, name: next });
    else if (input.current) input.current.value = path?.name ?? "";
  };
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  useEffect(() => () => latest.current(), []);
  // Renamed elsewhere (an agent, undo).
  useEffect(() => {
    typed.current = null;
    if (input.current) input.current.value = name;
  }, [name]);

  return (
    <FieldRow label="Name">
      <input
        ref={input}
        aria-label="Name"
        defaultValue={name}
        onChange={(e) => {
          typed.current = e.target.value;
        }}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            typed.current = null;
            e.currentTarget.value = name;
          } else if (e.key !== "Enter") return;
          e.currentTarget.blur();
        }}
        className="h-7 w-full min-w-0 rounded-sm border border-border bg-surface-sunken px-2 text-xs text-foreground outline-none focus:border-ring"
      />
    </FieldRow>
  );
}
