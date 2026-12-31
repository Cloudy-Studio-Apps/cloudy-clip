# element

Kinds of clip. Every kind (media, text, a plugin's sticker) is an **element**, declared once with
`defineElement`: its properties (values with ranges, defaults and hints for the panel), an
optional panel layout, how it is drawn and measured, how it shows on the timeline and how it is
created. Validation, defaults, the inspector panel and the MCP description come from that
declaration, and one command changes any element's values.

- **Tier:** core
- **Requires:** `project`, `animation` (keys are written through it)
- **Contributes:** key target `element` (`keyTargets` of `animation`, `element.keys.ts`): every field of
  `keyableFields`, so all numbers, colors, paints, enums and booleans of a clip's element but the `hidden`,
  `readOnly` and `keyframes: false` ones (one hidden only by `visibleWhen` stays keyable; the inspector
  just doesn't draw its row). They are `live`: the preview draws one while it is dragged. `wrap` on a number makes its new tracks go on by whole turns past the range.
- **Points it owns** (`element.points.ts`): `elements` (keyed by `kind`), `sharedGroups` (by `id`,
  e.g. transform), `propTypes` (by `name`, e.g. font). Read by the registry (`ElementApi`).
- **API:** `ElementApi` (`element.registry.ts`): `get(kind)` → `ResolvedElement` (definition,
  supported groups narrowed by `except` and overrides (`label`, `name`, `control`, `ui`, `display`,
  `hidden`, `readOnly`, and `min`/`max` inside the group's range), every field by path, the patch schema),
  `list()`, `resolve(clip, format)` (stored props over the defaults, plus each group's values under
  its key), `warn(message)` (logs once per kernel). Worked out once, kept until a point changes.
- **Files:**
  - `element.types.ts`: `ElementDefinition`, `PropSpec`, `SharedGroup`, `PropType`, layout items,
    `CustomProps`/`CustomValues` (custom prop types extend them with `declare module`).
  - `logic/props.ts`: the `prop.*` builders and `defaultControl` (string → text/textarea, number →
    number, boolean → toggle, color → color, paint → paint, enum → segmented up to 4 values else select, custom →
    its type's control; a spec's own `control` wins).
  - `logic/schema.ts`: `patchSchema`: every field optional, groups partial, unknown keys refused,
    colors `#rrggbb` lowercased, `trim` strings trimmed before `min`; shared groups under their key. A
    property's `description` (what the value means; the panel doesn't show it) goes on its schema, so
    `element_describe` shows it.
  - `logic/paint.ts`: the `paint` kind of value (`prop.paint({ opacity })`, a `#rrggbb` color or a gradient): `paintStyle` (a canvas fill style for a box centered on the origin; an angle runs clockwise from left to right, its ends reaching the corners), `paintCss` (a CSS background), `rgbaColor` (a color and an opacity as CSS `rgba()`, for `text`'s shadow). Its schema is `project`'s `paintSchema` (a gradient is always written whole). It can be keyed.
  - `logic/names.ts` (`fieldNames`): every field's full name and section, following the panel's
    layout ("Position X", "Outline color"; `Font` + `Size` only if two fields were both "Size"; a
    property's `name`, for one whose panel label means little on its own, is used as it is), kept in
    `ResolvedElement.names`. Keyed fields (`element.keys.ts`) and so `keyframe_list_fields` use them.
  - `logic/labels.ts` (`labelOf`, `enumLabel`, exported): a field's or enum value's label; keyed enums
    carry `enumLabel` of every value, so a row reads like the control.
  - `logic/display.ts` (`toDisplay`/`fromDisplay`, exported: opacity 0–1 shown as %).
  - `logic/values.ts`: `mergeProps` (one level deep), `resolveProps`, `minimizeProps` (only what
    differs from the defaults; empty groups dropped), `getPath`.
  - `element.config.ts`: `elementConfig`, the numbers a panel is put together with (section orders,
    the most options shown side by side).
  - `logic/groups.ts`: `narrowGroup`. An element's `"<key>.<field>"` property narrows a shared
    field: only `label`, `control`, `ui`, `display`, `hidden`, `readOnly`, `min`, `max`, with
    `min`/`max` kept inside the group's range; anything else is ignored with a warning.
  - `logic/apply.ts`: what `element.setProps` / `element.resetProps` write. Props are merged over
    the resolved values, run through the element's `normalize`, then minimized. A group's values
    are merged over its defaults, run through its `normalize`, and removed when equal to the
    defaults (an untouched transform stays unset). A patch of shared groups only leaves the props
    alone (the element's `normalize` doesn't run). Resetting a whole group keeps its `readOnly` fields (`follow.pathId` changes only through `path.attach` / `path.detach`). A reset's props also go through `normalize`
    (with an empty patch) and are minimized; several paths of one group add up.
  - `element.guards.ts` (exported): `parsePatch` (schema + `read_only`), `checkGroupsApply`
    (a group on a track it doesn't apply to), `checkResetPaths` (unknown path →
    `invalid_props`, read-only → `read_only`).
  - `logic/animated.ts`: `splitAnimated(clip, patch, element)` → `{ keyed, rest }`: the patch's leaves
    whose path is a key track on the clip, and everything else (a group left empty is dropped).
    `element.setProps` takes `at` (timeline time): each keyed field gets a key through `animation`'s
    `keyAt` (on the clip's nearest frame when the playhead is outside it), all in one
    `animation.write`; then the rest is written static, on the clips as that write and its
    `afterWrite`s left them. A keyed field without `at` fails with `element.animated` (naming the path
    and `keyframe_set`), and one that no key target declares with `animation.not_keyable`; nothing is
    written. Keyed values skip the group's and the element's `normalize`. `element.resetProps` drops,
    through `animation.write` too, the tracks at or under a reset path, and with no paths every track
    that isn't `shared`.
  - `logic/keyable.ts`: `keyableFields(element, clip?, track?)` (exported) → `KeyableField[]`
    (`path`, `spec`, `blend`, `shared`): numbers (blend `number`), colors (`color`), paints (`paint`), enums and
    booleans (`step`); not strings, groups, custom values, `readOnly` fields or `keyframes: false`
    ones. A shared group's fields are left out where its `appliesTo` says no; without a clip and
    track that check is skipped (`element_describe` lists `keyable` per element this way).
  - Both commands write only the clips whose values really change; when none does they don't
    mutate, so no undo step is added.
- **Values:** `clip.props` holds only what differs from `defaults(format)`, so a value the clip
  doesn't store follows the project's format. Shared group values live under their own key
  (`clip.transform`).
  - **Missing value types:** a `custom` prop whose type isn't in `propTypes` parses as `z.never()`
    ("value type … is not registered"), so no value is accepted, and the registry logs once
    `element "<kind>": value type "<name>" for "<path>" is not registered (is its module loaded?)`.
  - `split(props, { duration, at })` (optional): what each half of a clip keeps of its own values (never a shared
    group's) when it is cut `at` after its start, for values that count time from the clip's edges; only those that
    change. `timeline.splitAt` calls it. Missing means both halves keep all of them.
  - `picture.overflow(props, { format, measure })` (optional): how far past its `size` it can paint, in output px before its transform; what redraws a clip keeps that much around it.
  - `picture.constant(props)` (optional): whether the picture stays the same as time passes with these values; missing means it may move. Its `draw` takes its place from `env.placement`, never from the shared groups in `props`: a change of those alone does not paint it again.
  - `picture.followsFrame(clip)` (optional): whether the picture takes its size from the frame; resizing a composition with `scale` skips such a clip.
  - `picture.ready(props, { time })` (optional): whether `draw` can paint now. The engine holds the
    frame while it says no, as for a video frame still decoding (rule 22); asking may start loading,
    and it must say yes once loading has failed. `DrawEnv.time` is the time since the clip started and `duration` how long
    the clip is. `still` asks for the picture at rest, to stand for the clip (`motion`'s tiles).
  - `DrawEnv.ensureFont` takes a `FaceRequest` (family, source, weight, style), a structural type
    that `fonts`' `FontRequest` fits, so `element` doesn't import `fonts`.
  - `logic/commands.ts`: `checkPanelCommand`, `layoutCommands(element)` (the command ids in its
    layout and its groups' sections, once each).
  - A section's `tab` names the inspector tab it shows in and is passed through as is. A `row` item's
    `label` names the whole row. `ElementApi.defaults(kind, format)`: what `resolve` gives for a clip
    that stores nothing, shared groups included.
  - `logic/layout.ts`: `resolveLayout(source, controlOf)` (source: a `LayoutSource`, so other property trees like a junction kind's use it too; fields from `indexFields`, `logic/fields.ts`) → sections + issues. Without a
    `layout`: "General" (top-level fields, order 0), then one section per group (order 10, 20, …,
    its toggle in the header), then each supported shared group's own section (its `layout` with
    paths under its key, or its fields; at its `order`, transform 900) unless the layout placed the
    group whole. A group alone in a section takes it over; next to other items it is a sub-section;
    `{ group, items }` shows only those fields; `{ title, items }` is an explicit sub-section; a
    sub-section inside one is shown flat (issue). Unknown paths are skipped and paths placed twice
    (outside a `row`) ignored (issues); a path in a `row` may be placed once more outside. A color
    (or paint) that names an `opacity` sibling places it too (its field edits both), so groups don't
    list the sibling and listing it again is "placed twice". Forgotten properties go to "Other"
    (order 10000, issue). `controlOf` is a `LayoutControlOf` (`element.types.ts`).
    Hidden fields never show. Labels default to `labelOf(path)`.
  - `logic/commands.ts`: `checkPanelCommand(id, command)`: placeable when it exists and takes
    `clipIds` (an array) plus at most one field; else `missing`, `no_clip_ids` or
    `too_many_fields`, each with a message for the log and the panel's warning row.
  - `logic/measure.ts`: `canvasTextMeasure(ctx)`, a `TextMeasure` over a 2D canvas (removes the
    trailing letter spacing the canvas adds; letter by letter without `ctx.letterSpacing`). The
    engine draws and the canvas tools hit-test with it.
- **Elements so far:** `media` (media module), `text` (text module), `sticker` (sticker module), `solid` (solid module), `composition` (composition module).
- **Creation:** an element's `create` entries (`{ panel, id, label, props?(format) }`) are shown by
  the timeline's `CreateTiles` and added with `timeline.addElement`.
- **Not yet:** saving projects (`version` migrations), lists of groups.

| Command              | MCP tool              | Notes                                                                                                                                                                                                                                    |
| -------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `element.setProps`   | `element_set_props`   | `clipIds` (one kind), `patch`. `element.clip_not_found`, `mixed_kinds`, `unknown_kind`, `invalid_props`, `read_only`, `animated`, `animation.not_keyable`                                                                                |
| `element.resetProps` | `element_reset_props` | `clipIds`, optional `paths` (fields, groups, or shared group keys); without paths every prop. `invalid_props`, `read_only`                                                                                                               |
| —                    | `element_describe`    | every element, or one `kind`: name, tracks, source, supports, JSON schema of the patch, defaults for the format, `commands` (panel commands, `layoutCommands`); a shared group's schema once under `groups` unless an element narrows it |

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
element.commands.ts  # elementCommands: The generic commands on any element's values. Also setProps, resetProps.
element.config.ts  # The numbers the element module works with: how a panel is put together from declared values.
element.guards.ts  # parsePatch: A patch of an element's values parsed by its schema (`element.invalid_props` with the Zod message when it doesn't fit), refusing read-only fields (`e… Also checkGroupsApply, checkResetPaths.
element.keys.ts  # The element's own fields as keyable ones: its numbers, colors, paints, enums and booleans.
element.mcp.ts  # Agents change any element with the same commands as the inspector.
element.module.ts  # Kinds of clip: the `elements`, `sharedGroups` and `propTypes` points, the registry that reads them, the generic commands that change any element's va…
element.points.ts  # elements: Every kind of clip (text, media, a plugin's). Also sharedGroups, propTypes.
element.ref.ts  # Handle of the element module: pass it to `require` / `useModule`.
element.registry.ts  # The element registry of one kernel: elements from the points, with their shared groups and schemas worked out once and kept until a point changes.
element.types.ts  # Types: PropKind, PropCondition, PropUi, PropSpec, PropertyTree, PropsOf, PropsPatch, CustomProps, +29.
index.ts  # Element module: kinds of clip declared once (properties, layout, picture, timeline look, creation) and the generic commands that change their values.
logic/
  animated.ts  # A patch split by what is animated: the leaves whose path is a key track on the clip (`keyed`, by path) and everything else (`rest`).
  apply.ts  # applyPropsPatch: The clip's stored props after `patch` (normalized, minimized). Also finishProps, applyGroupPatch, resetPaths.
  clip.ts  # The stored values of a shared group on a clip, as a plain record (empty when unset).
  commands.ts  # layoutCommands: The command ids placed in an element's panel (its layout and its groups' sections), once each. Also checkPanelCommand.
  define.ts  # defineElement: Declares an element. Also defineSharedGroup, definePropType.
  display.ts  # toDisplay: The value a control shows: the stored one times the display scale (opacity 0.6 → 60). Also fromDisplay.
  fields.ts  # Every field of a tree by path, groups first then their fields.
  groups.ts  # A shared group as an element uses it: without the `except` fields, with the element's `"<key>.<field>"` overrides applied.
  keyable.ts  # isKeyable: Whether a field can hold keys: a number, color, paint, enum or boolean that is shown and editable. Also keyableFields.
  labels.ts  # labelOf: A field name as a label: the last path segment, camelCase split, first letter upper case. Also enumLabel.
  layout.ts  # An element's panel: its layout (or a generated one) with every path checked and every control and label picked, then each supported shared group's se…
  measure.ts  # A `TextMeasure` over a 2D canvas context, so the engine and the canvas tools measure alike.
  names.ts  # Each field's full name and section, by path, following the panel's layout: the row's label or the property group's before the field's own ("Position…
  paint.ts  # How a paint (a color or a gradient) is drawn on a canvas and in CSS.
  paths.ts  # Every path in a patch: groups and their fields (`outline`, `outline.width`).
  props.ts  # prop: Builders of declared properties. Also defaultControl.
  schema.ts  # The schema of a patch of an element's values: every field optional, groups partial, unknown keys refused; supported shared groups parse under their k…
  values.ts  # mergeProps: `base` with `patch` applied; groups merge one level deep; `undefined` values are skipped. Also resolveProps, minimizeProps, getPath.
```

<!-- file-tree:end -->
