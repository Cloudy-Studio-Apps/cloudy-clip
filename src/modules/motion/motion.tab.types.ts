import type { ComponentType } from "react";
import type { KeyRef } from "@/modules/animation";
import type { PropsLive } from "@/modules/inspector";
import type { Clip, MotionPart } from "@/modules/project";
import type { Block, ClipPicture, MotionChange, MotionPresetDefinition } from "./motion.types";

/** A change of a part, without saying which. */
export type PartChange = Omit<MotionChange, "part">;

/** A part of the selected clips, as the sections of the tab see it. */
export interface MotionSubject {
  part: MotionPart;
  /** The selected clips that can have motion. */
  clips: readonly Clip[];
  /** Those that have the part. */
  having: readonly Clip[];
  /** The clip whose values show: the first that has the part. */
  lead: Clip;
  block: Block;
  /** What the part is called: its preset's name, or "Mixed". */
  name: string;
  /** Whether this is so for the part of any clip that has it. */
  some(test: (block: Block) => boolean): boolean;
  /** Whether the clips that have the part differ in a value of it. */
  mixed(read: (block: Block) => unknown): boolean;
  /** The preset, when every clip that has the part has the same one and it is there. */
  preset: MotionPresetDefinition | undefined;
}

/** What a row about the part gets. */
export interface MotionRowProps {
  subject: MotionSubject;
  edit: MotionEdit;
}

/** What a section of the tab gets. */
export interface MotionSectionProps extends MotionRowProps {
  /** A change that can start to move the clips that have the part: it asks first when their keys would meet it. */
  onAdd(change: PartChange, adding: string): void;
}

/** How the tab changes the part of the selected clips. */
export interface MotionEdit {
  /** The clips and presets it is about: another one ends what is being dragged. */
  key: string;
  /** Changes given as those of `motion.set`: drawn live by `input`, one command by `commit`. */
  live: PropsLive;
  /** One `motion.set` on these clips, then the part once. */
  set(change: PartChange): void;
}

/** A section of the tab under the part's name. */
export interface MotionSection {
  id: string;
  title: string;
  /** Whether it has anything for this part; an empty one isn't drawn. */
  shows(subject: MotionSubject): boolean;
  component: ComponentType<MotionSectionProps>;
}

/** A field with keys where a part would play, as the keys card shows it. */
export interface KeyedField {
  path: string;
  label: string;
  /** Its keys there. */
  keys: readonly KeyRef[];
  /** Where they are, as shares of that stretch. */
  at: readonly number[];
  first: string;
  last: string;
}

/** The answers to each question about keyframes that are there, but Cancel. */
export interface KeysAnswers {
  /** Adding a part where they are. */
  add: "keep" | "replace";
  /** Making one of them and a part. */
  convert: "convert";
}

/** What a question about keyframes that are there says, and what its answers do. */
export interface KeysAsked<K extends keyof KeysAnswers = keyof KeysAnswers> {
  kind: K;
  part: MotionPart;
  /** The name of the movement they meet. */
  adding: string;
  /** The names of the clips with keys there. */
  clips: readonly string[];
  /** The names of the fields that have them. */
  fields: readonly string[];
  answer(keys: KeysAnswers[K]): void;
}

/** What the Animation tab gives the pictures and controls inside it. */
export interface MotionTabValue {
  part: MotionPart;
  /** The clip the pictures are of. */
  clip: Clip;
  picture: ClipPicture | undefined;
}
