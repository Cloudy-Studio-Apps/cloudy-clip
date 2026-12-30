import { useState } from "react";
import type { KeyEase } from "@/modules/project";
import { Button } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { EaseThumb } from "./EaseThumb";

interface CurveNameProps {
  title: string;
  ease: KeyEase;
  /** The name offered, selected so typing replaces it. */
  name: string;
  /** Enter or Save, never with a blank name. */
  onName(name: string): void;
}

const selectAll = (input: HTMLInputElement | null) => {
  input?.focus();
  input?.select();
};

/** The box that asks for a saved curve's name, to save one and to rename one; it goes in a popover. */
export function CurveName({ title, ease, name, onName }: CurveNameProps) {
  const [typed, setTyped] = useState(name);
  const blank = !typed.trim();
  return (
    <form
      // No shortcut runs while this is open, wherever the focus is.
      data-own-keys=""
      // Takes the focus of a press between its parts, so the keys pressed next still come here.
      tabIndex={-1}
      className="flex flex-col gap-1.5 outline-none"
      onSubmit={(event) => {
        event.preventDefault();
        if (!blank) onName(typed);
      }}
    >
      <span className="font-hand text-sm font-bold">{title}</span>
      <div className="flex items-center gap-2">
        <span className="text-on">
          <EaseThumb ease={ease} />
        </span>
        <input
          ref={selectAll}
          aria-label="Name"
          value={typed}
          maxLength={keyframeConfig.curves.nameMax}
          className="w-40 rounded-xs border border-border-strong bg-background px-1.5 py-1 text-sm"
          onChange={(event) => setTyped(event.target.value)}
        />
        <Button type="submit" variant="primary" size="sm" disabled={blank}>
          Save
        </Button>
      </div>
    </form>
  );
}
