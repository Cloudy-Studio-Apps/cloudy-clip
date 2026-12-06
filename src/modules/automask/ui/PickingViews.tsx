import { useStore } from "zustand";
import { useModule } from "@/core";
import { SegmentedControl } from "@/ui";
import { automaskRef } from "../automask.ref";
import type { AutomaskUi } from "../automask.types";

const VIEWS: { value: AutomaskUi["view"]; label: string; hint: string }[] = [
  { value: "overlay", label: "Overlay", hint: "Overlay (1)" },
  { value: "matte", label: "Matte", hint: "Matte (2)" },
  { value: "cutout", label: "Cut-out", hint: "Cut-out (3)" },
  { value: "outline", label: "Outline", hint: "Outline (4)" },
];

/** The picking views as one switch, shared by the picking bar and the Follow chip. */
export function PickingViews() {
  const { ui } = useModule(automaskRef);
  const view = useStore(ui, (s) => s.view);
  return (
    <SegmentedControl
      label="View"
      options={VIEWS}
      value={view}
      className="gap-2.5 px-1"
      onChange={(next) => ui.setState({ view: next })}
    />
  );
}

/** A dashed divider between groups of the bar. */
export function BarSeparator() {
  return <span aria-hidden className="mx-1.5 h-4 border-l border-dashed border-border-strong" />;
}
