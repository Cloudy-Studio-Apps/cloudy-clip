import { Diamond } from "lucide-react";
import { useId } from "react";
import { useStore } from "zustand";
import { useModule } from "@/core";
import { projectRef } from "@/modules/project";
import { Button } from "@/ui";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import type { MotionSubject } from "../motion.tab.types";
import { useConvert } from "./convert.hook";
import { KeysQuestion } from "./KeysQuestion";

const { hint, reasons } = motionConfig.convert;

/** Turns the part into keyframes, or says why it can't. */
export function ConvertButton({ subject }: { subject: MotionSubject }) {
  const { blocked } = useModule(motionRef);
  const { convert, asked, dismiss } = useConvert(subject);
  const { having, part } = subject;
  const reason = useStore(useModule(projectRef).store.api, (state) =>
    having.map((clip) => blocked(state, clip, part)).find((why) => why !== undefined),
  );
  const note = useId();
  return (
    <div className="flex flex-col gap-1.5 px-3 pb-4 pt-3.5">
      <Button
        className="w-full bg-muted"
        disabled={reason !== undefined}
        aria-describedby={note}
        onClick={convert}
      >
        <Diamond />
        Convert to keyframes
      </Button>
      <p id={note} className="m-0 text-xs text-muted-foreground">
        {reason ? reasons[reason] : hint}
      </p>
      {asked && <KeysQuestion asked={asked} onCancel={dismiss} />}
    </div>
  );
}
