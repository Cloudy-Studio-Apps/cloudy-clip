import { useEffect, useMemo } from "react";
import { useStore } from "zustand";
import { microsToSeconds, roundTo, secondsToMicros, useModule } from "@/core";
import { FieldRow } from "@/modules/inspector";
import { projectRef } from "@/modules/project";
import { cn } from "@/ui";
import { gapOf, orderOf } from "../logic/order";
import { motionConfig } from "../motion.config";
import { motionRef } from "../motion.ref";
import type { MotionSectionProps } from "../motion.tab.types";
import type { StaggerOrder } from "../motion.types";
import { SliderRow } from "./SliderRow";
import { useStagger } from "./stagger.hook";

const { first, ...range } = motionConfig.stagger;
const ORDERS = Object.entries(motionConfig.orders) as [
  StaggerOrder,
  { label: string; places: readonly number[] },
][];

/** The clips one after another: the time between them, and in which order. */
export function StaggerSection({ subject }: MotionSectionProps) {
  const { view } = useModule(motionRef);
  const project = useModule(projectRef).store;
  const last = useStore(view, (s) => s.order);
  const { having, part } = subject;
  const order = useMemo(
    () => orderOf(project.getState(), having, part, last),
    [having, last, part, project],
  );
  const stagger = useStagger(subject);
  const { cancel } = stagger;
  useEffect(() => cancel, [cancel]);
  const gap = gapOf(having, part);
  return (
    <>
      <SliderRow
        label="Delay each"
        unit="s"
        {...range}
        value={roundTo(microsToSeconds(gap), 2)}
        changed={gap !== 0}
        mixed={false}
        onInput={(seconds) => stagger.input(secondsToMicros(seconds), order)}
        onCommit={(seconds) => void stagger.commit(secondsToMicros(seconds), order)}
        onCancel={cancel}
        onReset={() => void stagger.commit(0, order)}
      />
      <FieldRow label="Order">
        <div role="radiogroup" aria-label="Order" className="grid min-w-0 flex-1 grid-cols-4 gap-1">
          {ORDERS.map(([id, { label, places }]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={id === order}
              className={cn(
                "flex min-w-0 cursor-pointer flex-col items-center gap-0.5 rounded-sm border px-0.5 pb-0.5 pt-1.5",
                id === order
                  ? "border-on bg-primary-soft text-on"
                  : "border-border-strong bg-background text-border-strong hover:bg-hover",
              )}
              onClick={() => {
                view.setState({ order: id });
                void stagger.commit(gap || secondsToMicros(first), id);
              }}
            >
              <svg aria-hidden viewBox="0 0 46 24" className="w-10 fill-current">
                {places.map((place, i) => (
                  <rect key={i} x={3 + place * 7} y={1 + i * 6} width="18" height="4" rx="1" />
                ))}
              </svg>
              <span
                className={cn(
                  "max-w-full truncate text-2xs",
                  id === order ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {label}
              </span>
            </button>
          ))}
        </div>
      </FieldRow>
    </>
  );
}
