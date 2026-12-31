import { prop, type LayoutSource, type PropertyTree } from "@/modules/element";
import { layoutSourceOf } from "@/modules/inspector";
import { textPanelLayout, textProperties } from "@/modules/text";

// The words are a cue's own, edited in the list, and so is how it moves; a style has the rest of a text clip.
const look: PropertyTree = Object.fromEntries(
  Object.entries(textProperties).filter(([key]) => key !== "text" && key !== "animations"),
);
const sections = textPanelLayout.filter((section) => !section.items.includes("text"));

/** A cue's look in the text element's own sections, without its words. */
export const cueSource: LayoutSource = {
  ...layoutSourceOf("text", look),
  definition: { kind: "text", properties: look, layout: sections },
};

const position = (label: string) => prop.number({ label, unit: "px", ui: { step: 1 } });
const styleTree: PropertyTree = {
  ...look,
  position: prop.group({ label: "Position" }, { x: position("X"), y: position("Y") }),
};

/** A style's values: a cue's look, then Position (x / y from the frame's center). */
export const styleSource: LayoutSource = {
  ...layoutSourceOf("subtitle-style", styleTree),
  definition: {
    kind: "subtitle-style",
    properties: styleTree,
    layout: [...sections, { title: "Position", tab: "text", items: ["position"] }],
  },
};
