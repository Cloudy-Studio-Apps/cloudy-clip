import { Type } from "lucide-react";
import { defineElement, prop } from "@/modules/element";
import { fontsRef } from "@/modules/fonts";
import { checkExplicitFace } from "./logic/faces";
import { defaultTextStyle, textLayout, textOverflow } from "./logic/layout";
import { presetStyle, presetTransform } from "./logic/presets";
import { WEIGHT_LABELS } from "./logic/weights";
import { snapStyleToFamily } from "./logic/snap";
import { textConfig } from "./text.config";
import { drawText } from "./text.draw";
import { textPanelLayout } from "./text.panel";
import type { TextProps } from "./text.types";

const { defaults, ranges } = textConfig;

const opacity = (o: { label?: string } = {}) =>
  prop.number({
    ...o,
    ...ranges.opacity,
    display: { scale: 100, unit: "%" },
    control: "slider",
  });

/** A text clip's declared values: words, font and the look of fill, outline, background, shadow. */
export const textProperties = {
  text: prop.string({ min: 1, trim: true, multiline: true, label: "Words" }),
  font: prop.custom("font", { sources: ["bundled", "installed", "google"] }),
  size: prop.number({
    ...ranges.size,
    unit: "px",
    control: "slider",
  }),
  weight: prop.enum(["100", "200", "300", "400", "500", "600", "700", "800", "900"], {
    control: "font-weight",
    labels: WEIGHT_LABELS,
    name: "Weight",
  }),
  italic: prop.boolean({ control: "font-italic", name: "Italic" }),
  letterSpacing: prop.number({
    ...ranges.letterSpacing,
    unit: "px",
    control: "slider",
    label: "Letters",
    name: "Letter spacing",
  }),
  lineHeight: prop.number({
    ...ranges.lineHeight,
    unit: "×",
    control: "slider",
    label: "Lines",
    name: "Line height",
  }),
  align: prop.enum(["left", "center", "right"]),
  uppercase: prop.boolean({ control: "icon-toggle", icon: "CaseUpper", name: "Uppercase" }),
  fill: prop.group(
    { label: "Fill" },
    {
      paint: prop.paint({ label: "Fill", opacity: "opacity" }),
      opacity: opacity({ label: "Opacity" }),
    },
  ),
  outline: prop.group(
    { label: "Outline", toggle: "enabled" },
    {
      enabled: prop.boolean(),
      color: prop.color(),
      width: prop.number({
        ...ranges.outlineWidth,
        unit: "px",
        control: "slider",
      }),
    },
  ),
  background: prop.group(
    { label: "Background", toggle: "enabled" },
    {
      enabled: prop.boolean(),
      color: prop.color({ opacity: "opacity" }),
      opacity: opacity(),
      padding: prop.number({
        ...ranges.box,
        unit: "px",
        control: "slider",
      }),
      radius: prop.number({
        ...ranges.box,
        unit: "px",
        control: "slider",
      }),
    },
  ),
  shadow: prop.group(
    { label: "Shadow", toggle: "enabled" },
    {
      enabled: prop.boolean(),
      color: prop.color({ opacity: "opacity" }),
      opacity: opacity(),
      blur: prop.number({
        ...ranges.shadowReach,
        unit: "px",
        control: "slider",
      }),
      distance: prop.number({
        ...ranges.shadowReach,
        unit: "px",
        control: "slider",
      }),
      angle: prop.number({
        ...ranges.shadowAngle,
        unit: "°",
        control: "slider",
      }),
    },
  ),
};

/**
 * Text over the video: words in a font, with fill, outline, background box and shadow. No source
 * file, so it can be any length; it sits on video tracks and is placed with the transform tools.
 */
export const textElement = defineElement<typeof textProperties, TextProps>({
  kind: "text",
  name: "Text",
  source: "none",
  tracks: ["video"],
  supports: { transform: true, composite: true, follow: true, space: true },
  properties: textProperties,
  layout: textPanelLayout,
  defaults: (format) => ({ text: defaults.words, ...defaultTextStyle(format) }),
  normalize(next, env) {
    // Only a list that is already loaded is checked; commands never wait for the network.
    const families = env.require(fontsRef).knownFamilies();
    checkExplicitFace(next, env.patch, families);
    return { ...next, ...snapStyleToFamily(next, families) };
  },
  display: (clip) => ({
    icon: Type,
    color: "clip-type",
    label: typeof clip.props.text === "string" ? clip.props.text : defaults.words,
    body: "none",
  }),
  create: [
    { panel: "text", id: "plain", label: "Text" },
    { panel: "text", id: "title", label: "Title", props: (format) => presetStyle("title", format) },
    {
      panel: "text",
      id: "lower-third",
      label: "Lower third",
      props: (format) => ({
        ...presetStyle("lower-third", format),
        transform: presetTransform("lower-third", format),
      }),
    },
  ],
  picture: {
    fit: "none",
    size: (props, env) => textLayout(props.text, props, env.measure).box,
    overflow: textOverflow,
    draw: drawText,
    constant: () => true,
  },
});
