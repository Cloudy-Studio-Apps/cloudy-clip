import type { PointReader } from "@/core";
import type { ProjectState } from "@/modules/project";
import { keyOwners } from "./animation.points";
import type { AnimationApi, KeyField, KeyOwner } from "./animation.types";
import { writeKeys } from "./animation.write";

/**
 * The owners of one kernel, found once per project state (a state never changes in place) and kept
 * until a point changes, with a map of each one's fields by path.
 */
export function createAnimationApi(points: PointReader): {
  api: AnimationApi;
  dispose(): void;
} {
  let states = new WeakMap<ProjectState, Map<string, KeyOwner>>();
  const fields = new WeakMap<KeyOwner, ReadonlyMap<string, KeyField>>();
  const unsubscribe = points.subscribe(() => {
    states = new WeakMap();
  });

  const ownersOf = (state: ProjectState) => {
    let owners = states.get(state);
    if (!owners) states.set(state, (owners = new Map()));
    return owners;
  };
  /** The owner already known by this id, or this one from now on. */
  const kept = (state: ProjectState, owner: KeyOwner) => {
    const owners = ownersOf(state);
    const known = owners.get(owner.id);
    if (!known) owners.set(owner.id, owner);
    return known ?? owner;
  };

  const api: AnimationApi = {
    owner(state, id) {
      const known = ownersOf(state).get(id);
      if (known) return known;
      for (const kind of points.get(keyOwners)) {
        const owner = kind.find(state, id);
        if (owner) return kept(state, owner);
      }
      return undefined;
    },
    ownerIds: () =>
      points
        .get(keyOwners)
        .map(({ ids }) => ids)
        .join(" or "),
    animated: (state, compositionId) =>
      points
        .get(keyOwners)
        .flatMap((kind) => kind.animated(state, compositionId).map((owner) => kept(state, owner))),
    field(owner, path) {
      let byPath = fields.get(owner);
      if (!byPath) {
        byPath = new Map(owner.fields.map((field) => [field.path, field]));
        fields.set(owner, byPath);
      }
      return byPath.get(path);
    },
    write: (ctx, edits, settle) => writeKeys(api, ctx, edits, settle),
  };
  return { api, dispose: unsubscribe };
}
