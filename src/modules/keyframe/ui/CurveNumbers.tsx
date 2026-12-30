import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { useKernel } from "@/core";
import type { KeyRef } from "@/modules/animation";
import type { KeyEase } from "@/modules/project";
import { NumberField } from "@/ui";
import { keyframeConfig } from "../keyframe.config";
import type { NumbersHandle, ShowEdit } from "../keyframe.grips.types";
import { easeEdit } from "../logic/edits";
import { refId } from "../logic/picking";
import { easeNumbers } from "../logic/value";
import { cancelsDrag, saveEdit } from "./grip.drag";
import { useLeaveBox } from "./leave.hook";
import { useCurrentOwnerOf } from "./owner.hook";

interface CurveNumbersProps {
  ref: Ref<NumbersHandle>;
  /** The part, by its left key, and its curve. */
  segment: KeyRef;
  ease: KeyEase;
  /** Begins to show edits on the graph, as a pulled grip does. */
  startPreview(): ShowEdit;
}

/**
 * The numbers of a curve, beside its name: dragged by their names or typed, each change one undo step. The
 * graph follows a drag, and the numbers follow a pulled knob, written in the DOM.
 */
export function CurveNumbers({ ref, segment, ease, startPreview }: CurveNumbersProps) {
  const { bus } = useKernel();
  const ownerOf = useCurrentOwnerOf();
  const box = useRef<HTMLDivElement>(null);
  /** The preview of a number being dragged. */
  const preview = useRef<ShowEdit>(undefined);
  /** Whether the boxes show numbers that aren't saved. */
  const unsaved = useRef(false);
  useLeaveBox(box);

  useImperativeHandle(
    ref,
    () => ({
      show(next) {
        // Nothing to put back: a number may be half typed.
        if (!next && !unsaved.current) return;
        unsaved.current = next !== undefined;
        const inputs = box.current?.querySelectorAll("input") ?? [];
        easeNumbers(next ?? ease).forEach(({ value }, i) => {
          const input = inputs[i];
          if (input) input.value = String(value);
        });
      },
    }),
    [ease],
  );

  const clear = () => {
    preview.current?.(undefined);
    preview.current = undefined;
  };
  // Its part can go in the middle of a drag (an agent, an undo).
  useEffect(() => clear, []);

  const numbers = easeNumbers(ease);
  /** The curve with another number. One that is as shown stays as stored, which can have more decimals. */
  const edit = (name: string, next: number) => {
    const same = numbers.some(({ name: own, value }) => own === name && value === next);
    return easeEdit(
      new Map([[refId(segment), same ? ease : ({ ...ease, [name]: next } as KeyEase)]]),
    );
  };

  return (
    // No box of its own: a press between two numbers is the graph's.
    <div ref={box} className="contents">
      {numbers.map(({ name, label, min, max, step, value }) => (
        <div
          key={name}
          className="flex rounded-sm border border-border-strong bg-muted px-1 focus-within:border-ring"
        >
          <NumberField
            label={label}
            prefix={label}
            value={value}
            min={min}
            max={max}
            step={step}
            stepped
            pxPerStep={keyframeConfig.graph.tag.pxPerStep}
            cancelsOn={cancelsDrag}
            // Always as wide, whatever the number: the tag is measured once for each curve.
            className="!h-full !border-b-0 [&_input]:w-9 [&_input]:!flex-none"
            onInput={(next) => {
              preview.current ??= startPreview();
              preview.current(edit(name, next));
            }}
            onChange={(next) => void saveEdit(bus, ownerOf, edit(name, next)).then(clear)}
          />
        </div>
      ))}
    </div>
  );
}
