import { growsOrTurns } from "../logic/subject";
import type { MotionSection } from "../motion.tab.types";
import { AddSection } from "./AddSection";
import { MovementSection } from "./MovementSection";
import { StaggerSection } from "./StaggerSection";
import { TimingSection } from "./TimingSection";

/** The settings of a part, section by section. */
export const SECTIONS: readonly MotionSection[] = [
  {
    id: "movement",
    title: "Movement",
    shows: (subject) =>
      Object.keys(subject.preset?.properties ?? {}).length > 0 || growsOrTurns(subject),
    component: MovementSection,
  },
  { id: "timing", title: "Timing", shows: () => true, component: TimingSection },
  { id: "add", title: "Add to it", shows: ({ part }) => part !== "loop", component: AddSection },
  {
    id: "after",
    title: "One after another",
    shows: ({ having }) => having.length > 1,
    component: StaggerSection,
  },
];
