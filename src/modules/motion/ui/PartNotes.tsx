import type { Micros } from "@/core";
import { shownSeconds } from "../logic/subject";

interface PartNotesProps {
  /** A transition plays instead of the part. */
  joined: boolean;
  /** Keyframes play at the same time. */
  keyed: boolean;
  /** The clip is too short for it: how long it plays. */
  shortened: Micros | undefined;
}

/** What else is going on where the part plays. */
export function PartNotes({ joined, keyed, shortened }: PartNotesProps) {
  if (!joined && !keyed && shortened === undefined) return null;
  return (
    <div className="flex flex-col gap-1 border-l-2 border-warning pl-2 text-xs text-muted-foreground">
      {joined && (
        <p className="m-0">
          <b className="text-warning">A transition plays here instead.</b> Remove it and this
          animation plays.
        </p>
      )}
      {keyed && (
        <p className="m-0">
          <b className="text-warning">Your keyframes move it here too.</b> Both movements add up.
        </p>
      )}
      {shortened !== undefined && (
        <p className="m-0">
          <b className="text-warning">Shortened to fit:</b> plays in {shownSeconds(shortened)} s.
        </p>
      )}
    </div>
  );
}
