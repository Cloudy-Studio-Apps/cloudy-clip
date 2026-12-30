// How the module's commands write keys that change what is beside them: no key says `smooth` when it isn't.
import type { CommandContext } from "@/core";
import {
  animationRef,
  editKeys,
  requireOwner,
  trackAt,
  type KeyEdit,
  type KeyRef,
  type PickedKeys,
} from "@/modules/animation";
import { projectRef, type KeyTrack } from "@/modules/project";
import { settleSmooth } from "./logic/smooth";

/** `animation`'s `editKeys`, and the keys it takes out of line lose their `smooth` (`settleSmooth`). */
export const editSettled = (
  ctx: CommandContext,
  keys: readonly KeyRef[],
  change: (at: PickedKeys) => KeyTrack | undefined,
): Promise<void> =>
  editKeys(ctx, keys, (at) => {
    const next = change(at);
    return next && settleSmooth(at.owner, at.track, next);
  });

/** `animation.write`, settled the same way, but for the keys with an id in `named`. */
export async function writeSettled(
  ctx: CommandContext,
  edits: readonly KeyEdit[],
  named?: ReadonlySet<string>,
): Promise<void> {
  const api = ctx.require(animationRef);
  const state = ctx.require(projectRef).store.getState();
  const settled = edits.map((edit): KeyEdit => {
    const owner = requireOwner(api, state, edit.ownerId);
    const tracks = Object.entries(edit.tracks).map(([path, next]) => {
      const old = trackAt(owner, path) ?? (next && { ...next, keys: [] });
      return [path, old && next && settleSmooth(owner, old, next, named)] as const;
    });
    return { ...edit, tracks: Object.fromEntries(tracks) };
  });
  await api.write(ctx, settled);
}
