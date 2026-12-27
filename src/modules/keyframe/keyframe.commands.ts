import { z } from "zod";
import { defineCommand } from "@/core";
import {
  animationRef,
  clampToOwner,
  requireField,
  requireOwner,
  type KeyEdit,
} from "@/modules/animation";
import { projectRef, trackValue } from "@/modules/project";
import { time } from "./keyframe.guards";
import { copyKeys, pasteKeys } from "./keyframe.clipboard.commands";
import { scaleKeys, setAfter, setEase } from "./keyframe.ease.commands";
import { moveKeys, removeKeys, setKey, setKeys, setKeyValues } from "./keyframe.edit.commands";
import { writeKeySpan } from "./keyframe.span.command";
import { toggleMode } from "./keyframe.view.commands";

/** Removes whole tracks. */
export const clearKeys = defineCommand({
  id: "keyframe.clear",
  label: "Clear keyframes",
  description:
    'Removes every key of the given fields of a clip ("paths", e.g. ["transform.x"]). The value each had at "at" (a timeline time, microseconds) becomes its static value. Fields without keys are skipped. Returns { cleared }, the paths.',
  undoable: true,
  input: z.object({ clipId: z.string(), paths: z.array(z.string()).min(1), at: time }),
  async run(ctx, input) {
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const owner = requireOwner(animation, state, input.clipId);
    const t = owner.toKeyTime(clampToOwner(owner, input.at));
    const edit: KeyEdit = { ownerId: owner.id, tracks: {}, statics: {} };
    for (const path of input.paths) {
      const track = owner.animation[path];
      if (!track) continue;
      requireField(animation, owner, path);
      edit.tracks[path] = undefined;
      edit.statics![path] = trackValue(track, t);
    }
    const cleared = Object.keys(edit.tracks);
    if (cleared.length > 0) await animation.write(ctx, [edit]);
    return { cleared };
  },
});

/** The keyframe module's commands. */
export const keyframeCommands = [
  setKey,
  setKeys,
  removeKeys,
  moveKeys,
  setKeyValues,
  writeKeySpan,
  clearKeys,
  setEase,
  setAfter,
  scaleKeys,
  copyKeys,
  pasteKeys,
  toggleMode,
];
