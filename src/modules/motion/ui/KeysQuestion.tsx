import type { ReactNode } from "react";
import { Button, Dialog } from "@/ui";
import { motionConfig } from "../motion.config";
import type { KeysAnswers, KeysAsked } from "../motion.tab.types";

interface Question<A> {
  title(who: string, where: string): string;
  /** What happens, by answer where there are several. */
  notes(adding: string): readonly { of?: string; says: ReactNode }[];
  /** The buttons after Cancel. `first` has the focus; Cancel has it where none is. */
  answers: readonly { id: A; label: string; variant?: "primary"; first?: true }[];
}

/** The words of each question about keyframes that are there. */
const QUESTIONS: { [K in keyof KeysAnswers]: Question<KeysAnswers[K]> } = {
  add: {
    title: (who, where) => `${who} keyframes ${where}`,
    notes: (adding) => [
      {
        of: "Keep both:",
        says: `your keyframes stay as they are and ${adding} is added on top. The clip can move more than you expect.`,
      },
      { of: "Replace:", says: `deletes those keyframes and uses only ${adding}.` },
    ],
    answers: [
      { id: "replace", label: "Replace keyframes" },
      // The one that loses nothing.
      { id: "keep", label: "Keep both", variant: "primary", first: true },
    ],
  },
  convert: {
    // Wherever they are: a curve that goes on into the part starts before it.
    title: (who) => `${who} keyframes that will be rewritten`,
    notes: (adding) => [
      {
        says: `${adding} and those keyframes become one new set, which looks the same.`,
      },
    ],
    answers: [{ id: "convert", label: "Convert", variant: "primary" }],
  },
};

/** Asked before a change meets keyframes that are there: what to do with them, or nothing at all. */
export function KeysQuestion<K extends keyof KeysAnswers>({
  asked,
  onCancel,
}: {
  asked: KeysAsked<K>;
  onCancel(): void;
}) {
  const { kind, part, adding, clips, fields, answer } = asked;
  const { title, notes, answers }: Question<KeysAnswers[K]> = QUESTIONS[kind];
  const who = clips.length === 1 ? `${clips[0]} has` : `${clips.length} clips have`;
  return (
    <Dialog
      title={title(who, motionConfig.parts[part].where)}
      onClose={onCancel}
      footer={
        <>
          <Button autoFocus={!answers.some(({ first }) => first)} onClick={onCancel}>
            Cancel
          </Button>
          {answers.map(({ id, label, variant, first }) => (
            <Button key={id} variant={variant} autoFocus={first} onClick={() => answer(id)}>
              {label}
            </Button>
          ))}
        </>
      }
    >
      <p className="m-0 text-sm">
        They change <b>{fields.join(", ")}</b>.
      </p>
      {notes(adding).map(({ of, says }, i) => (
        <p key={i} className="m-0 text-sm text-muted-foreground">
          {of && <b className="text-foreground">{of}</b>} {says}
        </p>
      ))}
    </Dialog>
  );
}
