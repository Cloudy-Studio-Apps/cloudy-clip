import { Button, Dialog } from "@/ui";
import { motionConfig } from "../motion.config";
import type { KeysAsked } from "../motion.tab.types";

/** Asked before a part is added where there are keyframes: keep them, delete them, or don't add it. */
export function KeysQuestion({ asked, onCancel }: { asked: KeysAsked; onCancel(): void }) {
  const { part, adding, clips, fields, answer } = asked;
  const who = clips.length === 1 ? `${clips[0]} has` : `${clips.length} clips have`;
  return (
    <Dialog
      title={`${who} keyframes ${motionConfig.parts[part].where}`}
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel}>Cancel</Button>
          <Button onClick={() => answer("replace")}>Replace keyframes</Button>
          {/* The one that loses nothing. */}
          <Button variant="primary" autoFocus onClick={() => answer("keep")}>
            Keep both
          </Button>
        </>
      }
    >
      <p className="m-0 text-sm">
        They change <b>{fields.join(", ")}</b>.
      </p>
      <p className="m-0 text-sm text-muted-foreground">
        <b className="text-foreground">Keep both:</b> your keyframes stay as they are and {adding}{" "}
        is added on top. The clip can move more than you expect.
      </p>
      <p className="m-0 text-sm text-muted-foreground">
        <b className="text-foreground">Replace:</b> deletes those keyframes and uses only {adding}.
      </p>
    </Dialog>
  );
}
