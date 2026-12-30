import type { InspectorSectionItem } from "@/modules/inspector";
import { motionConfig } from "../motion.config";
import type { MotionPresets } from "../motion.types";
import { MotionTab } from "./MotionTab";

export { DirectionControl } from "./DirectionControl";
export { MotionMarks } from "./MotionMarks";
export { MotionTrail } from "./MotionTrail";

/** The Animation tab: one entry that draws its own bands, for clips with a picture that can move. */
export const motionSection = (supported: MotionPresets["supported"]): InspectorSectionItem => ({
  id: "motion.tab",
  tab: motionConfig.tab,
  title: "Animation",
  order: 0,
  appliesTo: ({ clip, partner }, project) =>
    supported(project, clip) || (partner !== undefined && supported(project, partner.clip)),
  several: true,
  bare: true,
  component: MotionTab,
});
