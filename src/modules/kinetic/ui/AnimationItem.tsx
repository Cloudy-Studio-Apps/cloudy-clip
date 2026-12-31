import { useRef } from "react";
import { ChevronDown, Trash2 } from "lucide-react";
import { useModule, usePoint } from "@/core";
import { cn, IconButton, Switch } from "@/ui";
import { kineticConfig } from "../kinetic.config";
import { textAnimationPresets } from "../kinetic.points";
import { kineticRef } from "../kinetic.ref";
import type { SharedAnimation } from "../kinetic.types";
import { AnimationRows } from "./AnimationRows";
import { useAnimationEdit } from "./kinetic.edit.hook";

const { panel, summaries, whens } = kineticConfig;

interface AnimationItemProps {
  shared: SharedAnimation;
  open: boolean;
  onToggle(): void;
  /** The bin was pressed, on the row this button opens: the focus moves on before it goes. */
  onRemove(row: HTMLElement): void;
}

/** One animation: its name, what it moves by and when, its switch and bin, and its rows while open. */
export function AnimationItem({ shared, open, onToggle, onRemove }: AnimationItemProps) {
  const { animation, entries } = shared;
  // `find` reads the point: the name follows a preset that comes or goes.
  usePoint(textAnimationPresets);
  const row = useRef<HTMLButtonElement>(null);
  const name = useModule(kineticRef).find(animation.preset)?.name ?? animation.preset;
  const edit = useAnimationEdit(shared);
  const on = entries.every(({ animation: own }) => !own.off);
  const mixed = !on && entries.some(({ animation: own }) => !own.off);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <button
          ref={row}
          data-animation-row=""
          type="button"
          aria-expanded={open}
          className="flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left"
          onClick={onToggle}
        >
          <ChevronDown
            aria-hidden
            className={cn(
              "size-3.5 shrink-0 transition-transform duration-150 ease-out",
              !open && "-rotate-90",
            )}
          />
          <span className="truncate font-hand text-[13px] font-bold">{name}</span>
          <span className="ml-auto truncate text-2xs text-muted-foreground">
            {summaries[animation.by]} · {whens[animation.when]}
          </span>
        </button>
        {mixed && <span className="shrink-0 text-2xs text-muted-foreground">{panel.mixed}</span>}
        {/* Mixed reads as off, so pressing it turns all on. */}
        <Switch
          label={mixed ? `${panel.play(name)} (${panel.mixed})` : panel.play(name)}
          checked={on}
          onChange={(next) => edit.set({ on: next })}
        />
        <IconButton
          label={panel.remove(name)}
          onClick={() => {
            if (row.current) onRemove(row.current);
            edit.remove();
          }}
        >
          <Trash2 className="size-3.5" />
        </IconButton>
      </div>
      {open && <AnimationRows shared={shared} edit={edit} />}
    </div>
  );
}
