import type { InspectorSectionItem } from "@/modules/inspector";
import { motionConfig } from "@/modules/motion";
import { isTextClip } from "@/modules/text";
import { kineticConfig } from "../kinetic.config";
import { KineticSection } from "./KineticSection";

const { section, panel } = kineticConfig;

/** The text animations of the Animation tab, for one text clip or several. */
export const kineticSection: InspectorSectionItem = {
  ...section,
  tab: motionConfig.tab,
  title: panel.title,
  appliesTo: ({ clip }) => isTextClip(clip),
  several: true,
  bare: true,
  component: KineticSection,
};
