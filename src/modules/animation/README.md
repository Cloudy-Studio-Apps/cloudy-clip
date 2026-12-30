# animation

Who holds keys, what can be keyed, and how keys are written. A key belongs to an owner (a clip, or
anything another module says can hold keys) and is named by `{ ownerId, path, keyId }`. This module has
no UI and no commands: other modules declare their values here and write through it. Reading a value and
the tracks themselves are `project`'s, so a project plays without it. It is a core module of its own because
the core `element.setProps` writes keys and can't require the feature `keyframe`, and `project` can't own
points about elements and modules.

- **Tier:** core
- **Requires:** `project`
- **Contributes:** the owner kind `clip` (`keyOwners`)
- **Points it owns:**
  - `keyTargets` (id `animation.targets`, keyed by `id`): what of a clip can be keyed. When two targets
    declare one path, the first contributed has it.
  - `keyOwners` (id `animation.owners`, keyed by `kind`): what can hold keys. Ids are unique across the
    document, so an `ownerId` needs no kind next to it.
- **API** (`useModule(animationRef)` / `ctx.require(animationRef)`), all for one `ProjectState` of the store:
  - `owner(state, id)`: the `KeyOwner`, or undefined. Found once per state, the same object each time.
  - `ownerIds()`: what an `ownerId` can be, in words (every kind's `ids`).
  - `animated(state, compositionId)`: every owner with keys, clips first (by track order, then along the
    track), then the other kinds in the order they were contributed.
  - `field(owner, path)`: a `KeyField`, or undefined when it can't be keyed.
  - `write(ctx, edits, settle?)`: see Writing.
- **Exported for commands:** `editKeys(ctx, keys, change, options?)` runs `change` once per track the keys are on
  and writes the result (`field` is undefined where nothing declares the path any more, so those keys can
  still go, move and ease; a command that sets values asks `requireField`), with its `shapes` and
  `settle` as **Smooth keys** says;
  `keyAt(owner, field, time, value, ease?)` gives the field's track with a key there, the first one
  with the field's first curve (see Adding values and owners); with `value` undefined a key already
  there keeps its own, and a new one takes what the field shows;
  `trackAt(owner, path)` finds a track by a path from outside, where `owner.animation[path]` would also
  find what every object has (`constructor`); `reachAt(owner, t)` is where another key is the same
  key as one at key time `t` (`{ from, to }`): **two keys merge when they are half a frame apart or less
  on the timeline**, which on a clip at 0.1x is a tenth of that in its own time. Each side is measured by
  itself, so keys stay apart where the speed jumps. It comes from the owner's `toKeyTime` and
  `toTimeline`, so ramps, held frames and any other owner need nothing more; `emptyTrack`, `clampToOwner`, `checkKeyValue`,
  `requireOwner`, `requireField`, `requireKey` and `invalidValue`.
- **Exported for the graph of `keyframe`:** the sides of a key (`logic/slopes.ts`: `sideHandle`, `inLine`…),
  the curves its handles make (`logic/shaping.ts`: `withSide`, `turned`…), `settleSmooth` and `alignKeys`,
  and `animationConfig`, whose `sides` are the numbers they measure with.
- **Who declares owners:** this module (`clip`) and `sound` (`sound.track` and `sound.master`, the volume lines).
- **Who declares targets:** `element` (its fields and its shared groups'), `audio`, `speed`, `tint` and
  `mask`. `keyframe`'s commands and `element.setProps` / `resetProps` write through `write`.
- **Who writes keys without it:** commands that change static values and tracks together, which have to
  land in one `ctx.mutate`: `mask.update`, `mask.setPoints`, `mask.animatePoint`, `mask.convert` and
  `automask.toPath` (a mask's shape with its tracks), `transform.flip` (the sign of a value and of its
  keys), a change of a composition's format (positions, scale and masks, in `composition`), unfollowing a path
  (`project`'s `bakeFollow`), a speed ramp copied to linked clips (`speed`), a change of grade
  version (`tint`) and a switch between mix A and B (`sound`). They skip `write`'s checks, its settling of
  smooth keys and `afterWrite`.
- **Left out on purpose:** an `animation.*` command, since what users and agents run is `keyframe`'s. New
  kinds of blend can't be contributed: playing a project would then need the addon.

## Writing

| It wants to…                                                               | It uses                                     |
| -------------------------------------------------------------------------- | ------------------------------------------- |
| add, change or remove keys                                                 | `write`, or `editKeys` for keys by name     |
| drop tracks together with their thing (a deleted mask) in its own `mutate` | `setAnimation(clip, tracks)` from `project` |
| read a clip's values at a time                                             | `animatedClip` from `project`               |

`write` takes `KeyEdit`s: the new `tracks` of an owner by path (undefined, or a track without keys,
removes it) and, in `statics`, the value each field keeps where its track went (not used where a track is
left). Several edits of one owner apply in order. All of it is one undo step of the calling command:

1. Keys out of order are sorted and smooth keys settled (**Smooth keys**). Then everything is checked,
   and a failure changes nothing. A path that gets a track needs a field, unless it already had a track.
   New values are stored as `checkKeyValue` returns them (colors in lower case); those the owner's track
   already holds always pass, so an old key past its range never blocks an edit. A track that couldn't be
   opened again is refused: a `blend` that is neither the field's nor the current track's, a time that
   isn't finite, two keys with one id, a `value` curve off a number track, a curve a file can't keep (an
   infinite number; one the track already has passes). Removing a track needs no field.
2. The tracks that changed are stored in one `ctx.mutate`.
3. `commitStatic` of each field that lost its track (a whole value before what is inside it, as playing
   applies them), with a number brought into its range as playing
   does (`inRange`, whole turns with `wrap`), so an old key past it can always be deleted. A track
   without a field leaves no static value.
4. `afterWrite` of each owner, once, with the paths that changed. A clip runs its targets' `afterWrite`,
   each once, with the clip as it was before.

An owner deleted by step 3 or 4 is skipped from there on.

**Smooth keys.** The value goes through a `smooth` key at one speed. `write` keeps it so
(`settleSmooth`): each track is compared with the one the edits before it left, and a smooth key the edit
takes out of line has its handles turned, or loses its `smooth` where they can't be. Only smooth keys are
turned: beside any other key the handles stay as they are. How they turn is in `keyframe`'s README
(**Smooth**). Playing never settles. What the edit says of its own keys, by id:

| `settle` | For                                                                                                                                                       |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `named`  | keys that keep their `smooth` and their handles whatever happens (a key just added on the curve)                                                          |
| `given`  | keys whose curve the edit sets: it is never turned, and a smooth key it takes out of line isn't smooth any more. `editKeys` with `shapes` gives every key |
| `false`  | tracks stored as given: a drawn stroke, or an edit that settled them itself                                                                               |

| Error                       | When                                                                                         |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| `animation.owner_not_found` | nothing with that id can hold keys (the message lists what can: every kind's `ids`)          |
| `animation.not_keyable`     | the owner has no field at that path, and had no track or gets a new value                    |
| `animation.key_not_found`   | the owner has no such key                                                                    |
| `animation.invalid_value`   | the field can't hold the value, or the track is broken (details: `ownerId`, `path`, `keyId`) |

## Adding values and owners

`keyField` makes a complete field by kind of value: `number` (`range`, `wrap`, `display`), `color`, `paint` (a color or a gradient), `step`
(`values` and `labels`, or true and false without them) and `mix`, plain data that needs its `schema`.

A field's first key eases (`projectConfig.ease.first`), and the keys added after it carry its curve on. A
field whose moves should be even says `firstEase: "linear"` (any preset's id works), as volume, pan, the
volume lines and speed do; `step` fields jump, so they get none. A field whose keys all went counts as new.
A field too fine to pick from a menu (a mask point's coordinate) says `quiet`: it can be keyed, and the
keyframe panel's Add menu leaves it out. A field the preview can draw before it is saved, alone at its path
(`previewProps`), says `live`, as `element`'s do; `audio`, `mask`, `tint` and `speed` take their whole group
at once, so theirs change when the edit is saved.

```ts
// A value of a clip, stored under its own key (`clip.glow`), as `sound` is.
ctx.contribute(
  keyTargets,
  defineKeyTarget({
    id: "glow.keys",
    fields: (clip, track) =>
      track.kind !== "video"
        ? []
        : [
            keyField.number({
              path: "glow.amount",
              label: "Glow amount",
              section: "Glow",
              shared: true,
              range: { min: 0, max: 1 },
              display: { scale: 100, unit: "%" },
              read: (clip) => glowOf(clip).amount, // the clip is already at the time wanted
              commitStatic: (ctx, ownerId, value) =>
                ctx.execute(setGlow, { clipIds: [ownerId], amount: Number(value) }),
            }),
          ],
  }),
);

// Something that isn't a clip.
ctx.contribute(
  keyOwners,
  defineKeyOwner({
    kind: "acme.light",
    ids: "a light id", // for agents, when an id is no owner's
    find: (state, id) => lightOwner(state, id), // a KeyOwner, with or without keys
    animated: (state, compositionId) => lightsWithKeys(state, compositionId),
  }),
);
```

A `KeyOwner` says where its tracks are (`animation`, `write`), which timeline times its keys may take
(`start`, `end`), its composition's frame length and rate (`frame`: how close two keys merge; `fps`: what moved keys land on), how those become key times (`toKeyTime`, `toTimeline`) and its `fields`. A field's
`read(clip)` is only called for clips: any other owner answers in its own `read(field, time)`, and
its fields' `commitStatic` may do nothing. Such a field still needs a `read(clip)`, which is never called.

A non-clip owner's data belongs on a clip, a track or a composition: `ProjectState` and `Clip` are closed
types, so it takes a cast. Top-level data the app doesn't know survives save and reopen, but undoing a
step after someone else's later one doesn't bring it back (`projectPolicy.diff` doesn't see it). Opening a file doesn't
check or repair tracks stored outside the places `workspace/logic/format.tracks.ts` lists (clips, grade
versions, volume lines): the addon's `find` must cope with a broken one.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
animation.clip.ts  # Clips as owners of keys: their fields come from `keyTargets`, their time is `contentTime`.
animation.config.ts  # The numbers the animation module works with.
animation.edit.ts  # Runs `change` once on every track the keys are on, then writes them all in one step.
animation.guards.ts  # requireOwner: The owner, or `animation.owner_not_found`. Also requireField, requireKey, invalidValue, checkKeyValue.
animation.module.ts  # Who holds keys, what can be keyed, and how keys are written.
animation.points.ts  # keyTargets: What of a clip can be keyed (the element's fields, a module's own). Also keyOwners.
animation.ref.ts  # Handle of the animation module: pass it to `require` / `useModule`.
animation.registry.ts  # The owners of one kernel, found once per project state (a state never changes in place) and kept until a point changes, with a map of each one's fiel…
animation.sides.types.ts  # Types of the two sides of a key, and of what keeps them in line.
animation.types.ts  # Types: KeyRef, KeyPlace, NumberKeyField, ColorKeyField, PaintKeyField, StepKeyField, MixKeyField, KeyField, +8.
animation.write.ts  # Writes the edits in one `ctx.mutate`, then makes the static values and runs each owner's `afterWrite`, all inside the calling command (one undo step).
index.ts  # Animation module: who holds keys (clips, and what other modules contribute), what can be keyed, and how keys are written.
logic/
  define.ts  # defineKeyTarget: Declares values of a clip that can be keyed; contribute it to `keyTargets`. Also defineKeyOwner.
  field.ts  # Makes a complete field from what is particular to it, one function per kind of value: `number` takes `range`, `wrap` and `display`, `step` takes `val…
  plain.ts  # The first thing in a value a project file couldn't keep (a function, a class instance, `NaN`, null, undefined), in words, or undefined when it is all…
  settle.ts  # Smooth keys after an edit: their two sides brought back to one speed, or `smooth` gone where they can't be.
  shaping.ts  # The curves the handles of a segment make: one put elsewhere, taken off, brought out or turned to a speed.
  slopes.ts  # One side of a key: its handles, how far they reach and how fast the value moves there.
  track.ts  # trackAt: The owner's track at a path, or undefined. Also keyOf, clampToOwner, reachAt, emptyTrack, keyAt.
```

<!-- file-tree:end -->
