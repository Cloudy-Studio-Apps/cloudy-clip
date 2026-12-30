import type { CommandContext } from "@/core";
import { projectRef, type Keyframe, type KeyTrack } from "@/modules/project";
import { requireKey, requireOwner } from "./animation.guards";
import { animationRef } from "./animation.ref";
import type { KeyEdit, KeyRef, PickedKeys } from "./animation.types";

/**
 * Runs `change` once on every track the keys are on, then writes them all in one step. A key named
 * twice counts once. A track left without keys keeps its last key's value as the static one. A path
 * no longer declared comes without a `field`; a `change` that sets values asks `requireField` for
 * it. Fails with `animation.owner_not_found` or `animation.key_not_found`, and as `write` does,
 * changing nothing. With `shapes` the edit is about the curves themselves: none is turned, and a smooth
 * key they leave out of line loses its `smooth`. `settle: false` stores the tracks as given.
 */
export async function editKeys(
  ctx: CommandContext,
  keys: readonly KeyRef[],
  change: (at: PickedKeys) => KeyTrack | undefined,
  { shapes = false, settle }: { shapes?: boolean; settle?: false } = {},
): Promise<void> {
  const api = ctx.require(animationRef);
  const state = ctx.require(projectRef).store.getState();
  const tracks = new Map<string, Omit<PickedKeys, "picked"> & { picked: Set<Keyframe> }>();
  for (const ref of keys) {
    const { path } = ref;
    const owner = requireOwner(api, state, ref.ownerId);
    const { track, key } = requireKey(owner, ref);
    const id = JSON.stringify([owner.id, path]);
    const at = tracks.get(id);
    if (at) at.picked.add(key);
    else {
      const field = api.field(owner, path);
      tracks.set(id, { owner, path, field, track, picked: new Set([key]) });
    }
  }
  const edits = [...tracks.values()].map(({ picked, ...at }): KeyEdit => {
    const { path } = at;
    const next = change({ ...at, picked: [...picked] });
    const edit = { ownerId: at.owner.id, tracks: { [path]: next } };
    return next?.keys.length ? edit : { ...edit, statics: { [path]: at.track.keys.at(-1)!.value } };
  });
  const stored = edits.flatMap(({ tracks }) => Object.values(tracks));
  const given = shapes
    ? new Set(stored.flatMap((track) => track?.keys.map(({ id }) => id) ?? []))
    : undefined;
  await api.write(ctx, edits, settle ?? { given });
}
