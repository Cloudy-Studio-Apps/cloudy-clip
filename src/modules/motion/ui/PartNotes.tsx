interface PartNotesProps {
  /** A transition plays instead of the part. */
  joined: boolean;
  /** Keyframes play at the same time. */
  keyed: boolean;
}

/** What else is going on where the part plays. */
export function PartNotes({ joined, keyed }: PartNotesProps) {
  if (!joined && !keyed) return null;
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
    </div>
  );
}
