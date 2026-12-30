import { deepEqual, roundTo } from "@/core";
import { EASE_KINDS, projectConfig, type KeyEase } from "@/modules/project";
import { keyframeConfig } from "../keyframe.config";
import type { EditorForm } from "../keyframe.editor.types";
import { typedNumber } from "../logic/value";
import { EditorBox } from "./EditorBox";

const { decimals, straight } = keyframeConfig.editor;

interface EaseFieldsProps {
  ease: KeyEase;
  unread: EditorForm["unread"];
  /** A number changed: the same curve with it. */
  onChange(ease: KeyEase): void;
  onUnread(name: string, text: string | undefined): void;
}

/**
 * A box for each number of a curve, in the ranges its kind gives (`EASE_KINDS`); nothing for a kind
 * without any. A linear one shows a bezier's, and becomes one when they change.
 */
export function EaseFields({ ease, unread, onChange, onUnread }: EaseFieldsProps) {
  const curve: KeyEase = ease.kind === "linear" ? straight : ease;
  const params = Object.entries(EASE_KINDS[curve.kind].params);
  if (params.length === 0) return null;
  const numbers = curve as unknown as Readonly<Record<string, number>>;
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1.5">
      {params.map(([name, { label, min, max, step, missing }]) => (
        <div key={name} className="flex min-w-0 flex-col text-2xs text-subtle-foreground">
          <span aria-hidden>{label}</span>
          <EditorBox
            label={label}
            shown={String(roundTo((numbers[name] ?? missing)!, decimals))}
            unread={unread[name]}
            onUnread={(text) => onUnread(name, text)}
            onType={(text) => {
              const typed = typedNumber(text, { min, max });
              if (typed === undefined) return false;
              // A count takes only whole numbers.
              const kept = Number.isInteger(step) ? 0 : projectConfig.ease.decimals;
              const changed = { ...numbers, [name]: roundTo(typed, kept) };
              if (changed[name] === missing) delete changed[name];
              const next = changed as unknown as KeyEase;
              onChange(deepEqual(next, straight) ? { kind: "linear" } : next);
              return true;
            }}
          />
        </div>
      ))}
    </div>
  );
}
