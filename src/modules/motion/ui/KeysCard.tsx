import { useKernel, useModule } from "@/core";
import { FieldRow } from "@/modules/inspector";
import { keyframeRef, toggleMode } from "@/modules/keyframe";
import type { MotionPart } from "@/modules/project";
import { Button } from "@/ui";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import type { KeyedField } from "../motion.tab.types";

interface KeysCardProps {
  part: MotionPart;
  fields: readonly KeyedField[];
}

/** A part the clips don't have but do with keyframes: its fields, and the way to their panel. */
export function KeysCard({ part, fields }: KeysCardProps) {
  const { bus } = useKernel();
  const keyframes = useModule(keyframeRef);
  const { view } = useModule(motionRef);
  const { keyed } = motionConfig.parts[part];

  const open = async () => {
    const shown = await bus.run(toggleMode, { mode: "keys" });
    if (!shown.ok) return;
    const selection = fields.flatMap(({ keys }) => keys);
    const owners = new Set(selection.map(({ ownerId }) => ownerId));
    keyframes.view.setState((s) => ({
      selection,
      folded: s.folded.filter((id) => !owners.has(id)),
    }));
  };

  return (
    <div className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 font-hand text-md font-bold">
        <i aria-hidden className="size-2 shrink-0 rotate-45 bg-mark" />
        {keyed} has your keyframes
      </h3>
      {fields.map(({ path, label, at, first, last }) => (
        <FieldRow key={path} label={label}>
          <span aria-hidden className="relative mx-1.5 h-px min-w-0 flex-1 bg-border-strong">
            {at.map((share) => (
              <i
                key={share}
                className="absolute -top-[3px] -ml-[3px] size-[7px] rotate-45 bg-mark"
                style={{ left: `${share * 100}%` }}
              />
            ))}
          </span>
          <span className="ml-2 shrink-0 font-mono text-xs font-bold">
            {part === "loop" && at.length > 1
              ? `${at.length} keys`
              : at.length > 1
                ? `${first} → ${last}`
                : first}
          </span>
        </FieldRow>
      ))}
      <Button size="sm" variant="primary" className="mt-1" onClick={() => void open()}>
        Open the Keyframes panel
      </Button>
      <Button size="sm" data-motion-next="" onClick={() => view.setState({ choosing: true })}>
        Choose an animation
      </Button>
      <p className="m-0 text-xs text-muted-foreground">
        You will be asked before any keyframe changes.
      </p>
    </div>
  );
}
