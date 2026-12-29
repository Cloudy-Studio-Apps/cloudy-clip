import { TypedField } from "@/ui";

interface EditorBoxProps {
  label: string;
  /** What it holds, as text. */
  shown: string;
  /** Typed text that can't be read, shown instead. */
  unread: string | undefined;
  autoFocus?: boolean;
  /** Takes the typed text; false when it can't be read. */
  onType(text: string): boolean;
  /** The text `onType` refused, or undefined once there is none. */
  onUnread(text: string | undefined): void;
}

/** A box of the key popover. Text it can't read stays in it, marked, instead of being put back. */
export function EditorBox({ label, shown, unread, autoFocus, onType, onUnread }: EditorBoxProps) {
  return (
    <TypedField
      label={label}
      value={unread ?? shown}
      invalid={unread !== undefined}
      autoFocus={autoFocus}
      onCommit={(text) => {
        onUnread(text === shown || onType(text) ? undefined : text);
        return true;
      }}
    />
  );
}
