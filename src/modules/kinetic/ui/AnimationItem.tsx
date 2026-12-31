import { ChevronDown, Trash2 } from "lucide-react";
import { useModule } from "@/core";
import { cn, IconButton, Switch } from "@/ui";
import { kineticConfig } from "../kinetic.config";
import { kineticRef } from "../kinetic.ref";
import type { SharedAnimation } from "../kinetic.types";
import { AnimationRows } from "./AnimationRows";
import { useAnimationEdit } from "./kinetic.edit.hook";

const { panel, summaries, whens } = kineticConfig;

interface AnimationItemProps {
  shared: SharedAnimation;
  open: boolean;
  onToggle(): void;
}

/** One animation: its name, what it moves by and when, its switch and bin, and its rows while open. */
export function AnimationItem({ shared, open, onToggle }: AnimationItemProps) {
  const { animation, entries } = shared;
  const name = useModule(kineticRef).find(animation.preset)?.name ?? animation.preset;
  const edit = useAnimationEdit(shared);
  const on = entries.every(({ animation: own }) => !own.off);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <button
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
        <Switch label={panel.play(name)} checked={on} onChange={(next) => edit.set({ on: next })} />
        <IconButton label={panel.remove(name)} onClick={edit.remove}>
          <Trash2 className="size-3.5" />
        </IconButton>
      </div>
      {open && <AnimationRows shared={shared} edit={edit} />}
    </div>
  );
}
