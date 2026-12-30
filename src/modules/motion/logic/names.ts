/** What the questions about keyframes call clips and fields. */
import type { ElementApi } from "@/modules/element";
import type { Clip, ProjectState } from "@/modules/project";
import { motionConfig } from "../motion.config";

/** A clip as its timeline shows it. */
export const clipName = (elements: ElementApi, project: ProjectState, clip: Clip): string =>
  elements
    .get(clip.kind)
    ?.definition.display(clip, { project, track: project.tracks[clip.trackId] }).label ?? clip.kind;

/** Names by path, in the order the fields are listed everywhere. */
export const inOrder = (labels: ReadonlyMap<string, string>): string[] =>
  motionConfig.keyPaths.flatMap((path) => labels.get(path) ?? []);
