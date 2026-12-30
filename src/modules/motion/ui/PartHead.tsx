import { Play } from "lucide-react";
import { useModule } from "@/core";
import type { MotionPart } from "@/modules/project";
import { Button } from "@/ui";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import type { MotionEdit, MotionSubject } from "../motion.tab.types";

interface PartHeadProps {
  part: MotionPart;
  /** Missing while no clip has the part. */
  subject: MotionSubject | undefined;
  edit: MotionEdit;
  onMirror(to: MotionPart): void;
}

/** The preset the part has, the way to another, and what can be done with it as a whole. */
export function PartHead({ part, subject, edit, onMirror }: PartHeadProps) {
  const { view, playPart } = useModule(motionRef);
  const { how, mirror } = motionConfig.parts[part];
  const preset = subject?.preset;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="truncate font-hand text-md font-bold">{subject?.name ?? "Nothing yet"}</h3>
        <Button size="sm" data-motion-next="" onClick={() => view.setState({ choosing: true })}>
          {subject ? `Change how it ${how}` : `Choose how it ${how}`}
        </Button>
      </div>
      {subject && (
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            onClick={() =>
              playPart(
                subject.having.map(({ id }) => id),
                part,
                true,
              )
            }
          >
            <Play />
            Play it
          </Button>
          <Button
            size="sm"
            disabled={!preset}
            onClick={() =>
              preset &&
              // The waits of several belong to One after another.
              edit.set({ preset: preset.id, ...(subject.having.length === 1 && { delay: 0 }) })
            }
          >
            Reset
          </Button>
          {mirror && (
            <Button
              size="sm"
              disabled={!preset?.parts.includes(mirror.to)}
              onClick={() => onMirror(mirror.to)}
            >
              {mirror.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
