import { Save } from "lucide-react";
import { useState } from "react";
import { useModule } from "@/core";
import { Button, Popover } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import { keyframeRef } from "../keyframe.ref";
import { freeName } from "../logic/names";
import { saveBlock } from "../logic/save";
import { CurveName } from "./CurveName";
import { useCurves } from "./curves.hook";
import { usePickedCurve } from "./picked.curve.hook";

/**
 * The strip's Save curve: asks a name for the picked curve. While it can't be saved it is off and its
 * tooltip says why; it stays focusable so the reason can be reached.
 */
export function SaveCurve({ onSaved }: { onSaved(): void }) {
  const { curves } = useModule(keyframeRef);
  const list = useCurves();
  const picked = usePickedCurve();
  const [open, setOpen] = useState(false);
  const why = saveBlock(picked, list);
  const { ease } = picked;
  // A reason that turns up (an agent's edit) closes the box for good: it must not come back by itself.
  if (open && why) setOpen(false);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => setOpen(next && !why)}
      trigger={
        <Button
          size="sm"
          className="aria-disabled:opacity-40 [[data-compact]_&]:h-6"
          aria-disabled={why ? true : undefined}
          title={why ?? "Keep this curve to use it again"}
        >
          <Save aria-hidden />
          Save curve
        </Button>
      }
    >
      {ease && (
        <CurveName
          title="Save this curve"
          ease={ease}
          name={freeName(
            keyframeConfig.curves.firstName,
            list.map(({ label }) => label),
          )}
          onName={(name) => {
            curves.save(name, ease);
            setOpen(false);
            onSaved();
          }}
        />
      )}
    </Popover>
  );
}
