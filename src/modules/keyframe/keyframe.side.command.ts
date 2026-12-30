import { z } from "zod";
import { CommandFailure, defineCommand } from "@/core";
import { animationRef, invalidValue, requireKey, requireOwner, SIDES } from "@/modules/animation";
import { projectConfig, projectRef } from "@/modules/project";
import { setEase } from "./keyframe.ease.commands";
import { keyRef, keySides, LAST_EASE_HELP, OWNER_HELP } from "./keyframe.guards";
import type { SideStep } from "./keyframe.graph.types";
import type { FoundKey } from "./keyframe.types";
import { refId } from "./logic/picking";
import { atSpeed, SIDE_SWITCHES, sidesSet } from "./logic/switches";

/** Gives one side of keys a handle, a hold or a speed, or takes the first two away. */
export const setSide = defineCommand({
  id: "keyframe.setSide",
  label: "Set one side of keyframes",
  description: `Sets one side of keys, each { ownerId, path, keyId } (owner: ${OWNER_HELP}): "side" "in" is the way into the key (from the key before), "out" the way from it, "both" the two. Give at least one of: "handle" (true brings the side's handle out at the speed the curve has there; false takes it off, and the key loses "smooth"); "hold" (true: the value waits and then jumps; false takes the hold away, leaving the curve "${projectConfig.ease.first}" for "handle" or "speed" to apply to); "speed" (number fields only: how fast the value moves at the key on that side, in stored units per second of the timeline, not the "display" ones; brings a handle that is off out; a "smooth" key takes it on both sides, so it stays smooth). A side without a segment, or whose curve can't have it, is skipped while another side of a key can. To line up the two sides of a key use keyframe_set_ease with smooth: true. ${LAST_EASE_HELP} Fails with animation.owner_not_found, animation.key_not_found, animation.invalid_value (none of the three, "hold": true with "handle" or "speed", "speed" with "handle": false, or a speed on a field that isn't a number) or keyframe.no_side (no side of any key can have it: there is no curve there, or it has no handles, like Hold, Bounce or Spring), changing nothing. Returns { changed }, how many keys had a side changed.`,
  undoable: true,
  input: z.object({
    keys: z.array(keyRef).min(1),
    side: keySides.describe("Into the key, out of it, or both"),
    handle: z.boolean().optional().describe("The side's handle, out or off"),
    hold: z.boolean().optional().describe("Wait and then jump, or not"),
    speed: z.number().optional().describe("Stored units per second of the timeline"),
  }),
  async run(ctx, { keys, side, handle, hold, speed }) {
    const animation = ctx.require(animationRef);
    const state = ctx.require(projectRef).store.getState();
    // A key named twice counts once.
    const refs = [...new Map(keys.map((ref) => [refId(ref), ref])).values()];
    const found = refs.map((ref): FoundKey => {
      const owner = requireOwner(animation, state, ref.ownerId);
      return { ref, owner, ...requireKey(owner, ref) };
    });
    const refuse = ({ ref }: FoundKey, why: string) =>
      invalidValue(ref.path, why, { ownerId: ref.ownerId, keyId: ref.keyId });
    if (handle === undefined && hold === undefined && speed === undefined) {
      throw refuse(found[0]!, 'needs "handle", "hold" or "speed"');
    }
    if (hold && (handle !== undefined || speed !== undefined)) {
      throw refuse(found[0]!, 'can\'t take "handle" or "speed" with "hold": true');
    }
    const steps: SideStep[] = [];
    // The hold goes first, so the rest applies to the curve it leaves.
    if (hold !== undefined) steps.push({ what: SIDE_SWITCHES.hold, on: hold });
    if (handle !== undefined) steps.push({ what: SIDE_SWITCHES.handles, on: handle });
    if (speed !== undefined) {
      if (handle === false) throw refuse(found[0]!, 'can\'t take "speed" with "handle": false');
      const other = found.find(({ track }) => track.blend !== "number");
      if (other) throw refuse(other, "has no speed: it isn't a number");
      steps.push({ what: atSpeed(speed), on: true, keepsSmooth: true });
    }
    const made = sidesSet(found, side === "both" ? SIDES : [side], steps);
    if ("why" in made) throw new CommandFailure("keyframe.no_side", made.why);
    // Written as any new curve is, smooth keys and the last key's own included.
    if (made.changes.length > 0) await setEase.run(ctx, { changes: made.changes });
    return { changed: made.changed };
  },
});
