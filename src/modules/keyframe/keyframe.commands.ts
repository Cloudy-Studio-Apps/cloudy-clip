import { z } from "zod";
import { defineCommand } from "@/core";
import {
  animationRef,
  clampToOwner,
  requireField,
  requireOwner,
  trackAt,
  type KeyEdit,
} from "@/modules/animation";
import { projectRef, trackValue } from "@/modules/project";
import { OWNER_HELP, ownerId, time } from "./keyframe.guards";
import { changeKeys } from "./keyframe.change.command";
import { copyKeys, pasteKeys } from "./keyframe.clipboard.commands";
import { duplicateKeys } from "./keyframe.duplicate.command";
import { easeKeys, setEase, setLoop } from "./keyframe.ease.commands";
import { scaleKeys } from "./keyframe.scale.command";
import { setSide } from "./keyframe.side.command";
import { moveKeys, removeKeys, setKey, setKeys, setKeyValues } from "./keyframe.edit.commands";
import { toPoints } from "./keyframe.points.command";
import { writeKeySpan } from "./keyframe.span.command";
import { toggleMode } from "./keyframe.view.commands";

/** Removes whole tracks. */
export const clearKeys = defineCommand({
  id: "keyframe.clear",
  label: "Clear keyframes",
  description: `Removes every key of the given fields of an owner (${OWNER_HELP}; "paths", e.g. ["transform.x"]). The value each had at "at" (a timeline time, microseconds) becomes its static value (a volume line without keys is gone: the fader alone counts). Fields without keys are skipped. Fails with animation.owner_not_found, or animation.not_keyable for keys on a field that can't be keyed any more (keyframe_remove takes those), changing nothing. Returns { cleared }, the paths.`,
  undoable: true,
  input: z.object({ ownerId, paths: z.array(z.string()).min(1), at: time }),
  async run(ctx, input) {
    const state = ctx.require(projectRef).store.getState();
    const animation = ctx.require(animationRef);
    const owner = requireOwner(animation, state, input.ownerId);
    const t = owner.toKeyTime(clampToOwner(owner, input.at));
    const edit: KeyEdit = { ownerId: owner.id, tracks: {}, statics: {} };
    for (const path of input.paths) {
      const track = trackAt(owner, path);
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
  changeKeys,
  duplicateKeys,
  writeKeySpan,
  clearKeys,
  setEase,
  setSide,
  easeKeys,
  setLoop,
  scaleKeys,
  toPoints,
  copyKeys,
  pasteKeys,
  toggleMode,
];
