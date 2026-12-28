import { z } from "zod";
import { commandTool, defineMcpTool, errorResult, textResult } from "@/core";
import { projectRef } from "@/modules/project";
import { followersOf, tripSpan } from "./logic/followers";
import { choicesOf } from "./logic/trip";
import { createPath, removePaths, updatePath } from "./path.commands";
import { attachPath, detachPath } from "./path.follow.commands";
import { markPath, unmarkPath } from "./path.mark.commands";
import { retimePath, setTrip, spacePath } from "./path.trip.commands";

/** Reads the motion paths of a composition with the clips that follow each. */
const listPaths = defineMcpTool({
  name: "path_list",
  readOnly: true,
  description:
    "Returns the motion paths of a composition (yours open when compositionId is left out) as [{ id, name, closed, points, delay, followers }]. Points are in output pixels from the frame's center with their handles (inX/inY, outX/outY) as offsets. delay is how long after the one before each clip leaves (path_space). followers are the clips on the path in the order they leave, each { clipId, leaves, arrives, leave, arrive, repeat, laps }: when its trip starts and ends (timeline microseconds, which a split or trimmed clip may not reach) and its choices as path_trip takes them, leave and arrive null for a curve made by hand. A clip without a trip (without two Progress keys, like a frozen frame) stands at one place of the path: leaves, arrives, leave and arrive are all null. The parts of a split clip are one follower, named by the first.",
  input: z.object({ compositionId: z.string().optional() }),
  handler(input, ctx) {
    const { store, view } = ctx.require(projectRef);
    const state = store.getState();
    const id = input.compositionId ?? view.openFor(ctx.caller.key);
    if (!id || !state.compositions[id]) {
      return errorResult({
        code: "path.composition_not_found",
        message: id ? `No composition "${id}".` : "No composition is open.",
      });
    }
    return textResult(
      Object.values(state.paths ?? {})
        .filter((path) => path.compositionId === id)
        .map(({ id: pathId, name, closed, points, delay }) => ({
          id: pathId,
          name,
          closed,
          points,
          delay,
          followers: followersOf(state, pathId).map(({ clips: [clip] }) => ({
            clipId: clip!.id,
            ...(tripSpan(clip!) ?? { leaves: null, arrives: null }),
            ...choicesOf(clip!),
            repeat: clip!.follow!.repeat,
            laps: clip!.follow!.laps,
          })),
        })),
    );
  },
});

/** Agents draw, edit and follow paths with the same commands as the user. */
export const pathMcpTools = [
  listPaths,
  commandTool(createPath, { name: "path_create" }),
  commandTool(updatePath, { name: "path_update" }),
  commandTool(removePaths, { name: "path_remove" }),
  commandTool(attachPath, { name: "path_attach" }),
  commandTool(detachPath, { name: "path_detach" }),
  commandTool(setTrip, { name: "path_trip" }),
  commandTool(retimePath, { name: "path_retime" }),
  commandTool(markPath, { name: "path_mark" }),
  commandTool(unmarkPath, { name: "path_unmark" }),
  commandTool(spacePath, { name: "path_space" }),
];
