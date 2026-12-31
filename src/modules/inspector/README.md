# inspector

The right column of the editor, laid out like DaVinci Resolve's: a strip of icon tabs, sections as
bands with a switch and a reset, rows with a name column and an end column. With nothing selected it
shows the project (resolution, frame rate, clip count), how to connect an agent over MCP, and a tip
from the seal; with one clip, that clip's tabs (a linked picture + sound counts as one clip: the one
clicked, via the timeline's `selectionSubject`, with the partner's sections in the same tabs); with
several, which ones, under the sections that take several clips (`several` in `inspectorSections`), in the same tabs. With one junction selected (the timeline's `junctionSelection`), the junction's
panel, without tabs.

- **Tier:** feature
- **Requires:** `project`, `element` (layouts, values, `element.setProps`), `media` (the File tab), `preview` (live props),
  `timeline` (the selection), `junction` (kinds, `junction.set`/`junction.remove`)
- **Contributes:** panel `inspector.panel` (inspector slot); to its own points, the built-in
  controls, the `section` layout, the tabs Video, Audio, Transition and File, the sections Sound,
  Transition, Timing and Info, and the `reset` field action
- **Points it owns** (`inspector.points.ts`, read by `ElementPanel`):
  - `propertyControls` (keyed by `id`): `{ id, for: "field", component }` gets `FieldControlProps`
    (`clip`, `path`, `spec`, `value`, `values`, `label`, `disabled`, `live`); `{ id, for:
"command", component }` gets `CommandControlProps` (`clipIds`, `commandId`, `field?`, `label`,
    `icon?`, `run(input)`). Built in (`ui/controls/`): `text`, `textarea`, `number`, `slider`,
    `dial` (a number box for now), `toggle`, `icon-toggle`, `color` (with the sibling opacity the
    spec names), `paint` (`PaintField`: a color or a gradient, with the same sibling opacity), `segmented`, `select`; for commands `button` and `choices` (one button per enum
    value).
  - `sectionLayouts` (keyed by `id`): `{ id, component }` gets `SectionLayoutProps` (`section`,
    `clip`, `values`, `live`, `renderItem`, `enabled(path)`). Built in: `section`
    (`ui/PanelSection.tsx`): collapsible, the group's toggle as a `Switch` in the header (disabled
    when `enabled(header)` is false), items stay shown, disabled while it is off.
  - `inspectorTabs` (keyed by `id`): `{ id, label, icon, order, contextual? }`. A tab holds no logic:
    it is available exactly when a section lands in it, else greyed out, or left out when
    `contextual` (Text, Sticker, from their modules). `logic/tabs.ts`: `sectionTab`, `tabStates`,
    `pickTab` (the remembered tab while available, else the first available).
  - `inspectorSections` (keyed by `id`): `{ id, tab, title, order, appliesTo?(context, project),
several?, bare?, component }`, for what isn't a property of an element, so any module can add to any clip's
    panel. Drawn in the standard band unless `bare`. With `several` it shows for a selection of several clips too (`ui/several.panel.hook.ts`), given the first it applies to; it reads the rest from the selection. The component gets an `InspectorContext`
    (`clip`, `track`, `partner?`).
  - `fieldActions` (keyed by `id`): `{ id, order, appliesTo?(spec), component }`, the end of a row.
    Gets `FieldActionProps` (`clip`: a `PanelSubject`, also a junction; `paths`, `values`, `defaults?`, `live`, `disabled`). Keyframes (`keyframe` module) go here. A row's wrapper has `data-field-row`; an action may set `data-key-state` on it (`off`, `animated`, `on-key`) and the row's inputs take `text-on` / `text-mark`.
  - A section of an element or shared group picks its tab with `tab` in its `LayoutSection`
    (`"video"` when it names none). A tab that isn't registered is warned about once and the section
    lands in the first tab, so no property is lost.
  - Every built-in field control passes `disabled` (read-only or `enabledWhen` false) to its kit
    field, so a disabled field can't send a command.
- **API:** `InspectorApi.view`: the tab per clip kind and the folded sections, per kernel and never
  in history (`inspector.view.store.ts`). `InspectorApi.recents`: the recent colors of every color field (`store` of `{ colors }`,
  `push(color)`), per kernel, saved in `localStorage` key `cloudy-clip.colors.recent` (`inspectorConfig.recents`, max 12;
  `inspector.recents.store.ts`, `logic/recents.ts`). Of a gradient only a color picked for a stop enters (`pickedColor`). Exported for custom controls:
  `PanelSubject` (a clip or a junction, what a panel is about), `ClipTabSections({ tab, noClip?, noSections? })` (the selected clip's sections of one tab, drawn as here, for a page without the inspector: the Sound page's Clip tab), `usePropsLive(clip)`, `useClipAtPlayhead(clip)` (the clip with its keyed values at the playhead), `FieldRow`, `InspectorSection`, `pathPatch`, `OptionFields({ subject, properties, stored, defaults, live, disabled })` (the values of a `PropertyTree` that aren't a clip's props, such as a preset's options: the fields `logic/options.ts` picks, each by its control; `live.input`/`commit` get the whole options object; with `live.reset` each row ends with its reset and marks a value that isn't the default), `ResetRow` (a field's row with that same end, for a value that can't be keyed). Both can be about several subjects at once: with `mixed`, a row says "mixed" where they differ, and `live` gets only what changed.
- **Files:** `ui/InspectorPanel.tsx` picks the view (`ProjectView`, `ClipView`, `MultiView`);
  `InspectorHeader` (project, junction and multi-select views; a clip shows no title) and `InspectorSection` (the band: `foldKey`, `leading` slot for a switch,
  `actions`, its fold state in `InspectorApi.view`) are shared by them; `InfoList` comes from `@/ui`.
  The header shows the clip's element `display`.
  - `ui/ClipView.tsx`: the header, `InspectorTabs` and `TabBody`; `ui/clip.context.hook.ts` (`useClipContext`: the clip, its track and partner). `ui/ClipTabSections.tsx`: the selection subject (as `InspectorPanel`; `noClip` without one), then `ClipTab` (`useClipContext`) and `ClipTabBody` (`useClipPanel(context, tab)` and `TabBody` for that one tab; `noSections` when it has none). `ui/clip.panel.hook.ts`
    (`useClipPanel`, with an optional fixed tab): reads the `elements` point, so an element registered after the panel opened
    shows; `panelLayout` (`logic/layout.ts`: `resolveLayout`, controls by `defaultControl`, custom
    types' control from `propTypes`) of the clip and its partner, memoized per kind. Shared group
    sections whose `appliesTo` is false for that clip are left out. Merges those with
    `inspectorSections`, grouped by tab and sorted by `order`.
  - `ui/ClipSection.tsx`: one section of an element, values resolved once per clip change.
    `ui/PropertySection.tsx`: draws a section by its layout from `sectionLayouts`, each item by
    `renderItem`: fields (`FieldItem`, hidden by `visibleWhen`, disabled by
    `readOnly`/`enabledWhen`), rows, sub-sections (`SubSection`: with a toggle, a `ToggleRow` and its fields below), commands (`CommandItem`).
    **A group's header switch (`toggle`) off disables its fields** instead of hiding them
    (`isEnabled(spec, values, path, fields)` also needs every enclosing group's switch on; the
    switch itself stays enabled), in `PanelSection` and `SubSection` alike.
  - **Rows:** `SliderRow` (exported) is a number that isn't a field of the clip: its name, a slider with its box and its reset. `FieldRow` is the name column and the control. The end column is drawn by `FieldItem`
    (or the row), not by controls, so a custom control gets it without doing anything, and a control
    with several rows (sticker variations) gets one. In a row with a `label`, `field.context.ts`
    tells fields to drop their name; a number then shows it as a prefix that scrubs.
  - **Reset:** `live.reset(paths)` (`PropsLive`), one undo step, for a row (`ui/ResetAction.tsx`) or a
    section's band. Clips run `element.resetProps`, because a merge can't remove keys of an object
    value (a sticker's variation). `logic/reset.ts`: the paths of an item or section (a color with
    its opacity; a section leaves out its header's switch and the user's words), `differs`. Junctions
    have no `reset`: `junction.set` can't clear an object value, so they show none.
  - `ui/sections.ts`: the built-in `inspectorSections`, with `SoundSection`, `JunctionsSection`
    (each junction of the clip as `JunctionBody`, titled by side), `FileSections` (the File tab's File and Metadata, from `media`), `TimingSection`.
  - `ui/CommandItem.tsx`: `checkPanelCommand(id, bus.get(id))`; the control is the item's
    `control`, else `button` (no field) or `choices` (an enum field). Runs `bus.execute(id, {
...input, clipIds: [clip.id] })`.
  - **Missing pieces never break the panel:** an unknown command, control, section layout,
    value type (a `custom` field whose `propTypes` entry is missing) or element shows a `WarningRow` in place ("… isn't available." / "… can't be shown." with the
    reason) and is logged once per kernel (`useWarnOnce` → `ElementApi.warn`); layout issues from
    `resolveLayout` are logged the same way.
  - `logic/conditions.ts`
    (`isVisible`, `isEnabled`), `logic/paths.ts` (`pathPatch("outline.width", 4)` →
    `{ outline: { width: 4 } }`).
  - `logic/live.ts`: `createPropsLive({ preview, read, commit })`: `input(patch)` merges into the
    pending patch and only redraws (`PreviewApi.previewProps`); `commit(patch)` sends one
    `element.setProps` with everything input so far, skipped when `livePatchChanged` says nothing
    differs from the resolved values (or the clip is gone), then clears the preview (input made
    while that command runs stays in the preview and goes with the next commit); `cancel()` drops
    the pending patch and clears the preview, sending nothing (a color drag given up with Escape); `dispose`
    clears without committing (clip deleted or deselected mid-drag). `ui/props.live.hook.ts`:
    `usePropsLive(clip)` wraps it per clip and disposes on unmount.
  - `ui/clip.values.hook.ts`: `useClipAtPlayhead(clip)`, the clip with its animated values at the playhead (`animatedClip` at `clampToClip`), which `ClipSection` resolves for its fields. A clip with no `animation` is returned as is and subscribes to nothing; otherwise it follows `playback.onTime` at most every 100 ms while playing, and is right as a press starts (`onPressInPlay`), and sets state only when a value differs. `usePropsLive` commits `element.setProps` with `at` (the playhead), and reads the values at the playhead, so an animated field writes a key.
  - `ui/PropertyPanel.tsx`: every section of a `LayoutSource` without tabs, for junctions.
    `renderCommand` draws command items (junctions have none: they show as unavailable). Controls
    get a `PanelSubject` (`{ id, kind }`) in `clip`.
  - `ui/JunctionView.tsx`: header with the junction's `display` (a missing kind shows "(not
    available)", no values, still Remove), then `ui/JunctionBody.tsx`: a band with a Duration row in
    seconds (`junction.set { duration }` in integer µs, limits from `durationLimits`, only for kinds
    that overlap) and a Remove button (`junction.remove`); the kind's values through `PropertyPanel`,
    committed by `ui/junction.live.hook.ts` (`createPropsLive` with no preview) as
    `junction.set { junctionIds, patch }`. `logic/junction.ts`: `junctionSetInput`;
    `logic/source.ts`: `layoutSourceOf` (a kind's properties as a `LayoutSource`). `PropertyPanel`,
    `createPropsLive` and `layoutSourceOf` are exported for other panels.
    For several clips at once: `useClipsLive({ clips, about, shown, commit })` (`ui/clips.live.hook.ts`), live
    edits through a command of one's own, dropped once `about` a clip is another, and
    `useSelectedClips(context, accepts)` (`ui/selected.clips.hook.ts`), the clips such a section is about.
- **Not yet:** a real dial; editing the properties of several selected clips at once; an Effects tab; a switch on
  Transform (it needs an `enabled` value `clipPlacement` and the canvas tools honor).

No commands or MCP tools of its own: agents read the same data with `project_get_state` and
change it with `element_set_props`.

The Audio tab's sound controls come from the `audio` module through `inspectorSections`; this module keeps only the Sound section (track and mute).

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # What this folder exports.
inspector.config.ts  # The values the inspector's controls work with.
inspector.module.ts  # The right column: the project, or the selected clip's panel generated from its element (each value with its control, live while dragging, one command…
inspector.points.ts  # propertyControls: Controls that edit a value or run a command in an element's panel, by id (`slider`, `color`, `font-picker`, …). Also sectionLayouts, inspectorTabs, inspectorSections, fieldActions.
inspector.recents.store.ts  # Creates the recent colors of one kernel, read from `localStorage` (failures are ignored).
inspector.ref.ts  # Handle of the inspector module: pass it to `require` / `useModule`.
inspector.types.ts  # Types: RecentColors, InspectorViewState, InspectorView, InspectorApi, InspectorTab, TabState, PanelEntry, SeveralEntry, +20.
inspector.view.store.ts  # Creates the panel's view state of one kernel.
logic/
  conditions.ts  # isVisible: Whether a field shows, from its `visibleWhen`. Also isEnabled.
  junction.ts  # The `junction.set` input for one junction: the patch as is, the duration in integer µs.
  layout.ts  # A subject's panel, each field with the control it uses by default.
  live.ts  # livePatchChanged: Whether applying `patch` would change any of the `resolved` values (groups field by field). Also createPropsLive.
  options.ts  # The options that are shown, in declaration order, each with the control that edits it.
  paths.ts  # pathPatch: A patch that sets `value` at a dotted path: `("outline.width", 4)` → `{ outline: { width: 4 } }`. Also withOpacity.
  recents.ts  # pushRecent: `list` with `color` first: a repeat moves to the front (case ignored), and the list is capped at `max`. Also pickedColor.
  reset.ts  # itemPaths: The paths an item edits (every field of a row or sub-section). Also rowSpecs, sectionPaths, differs.
  source.ts  # A kind's properties as something `resolveLayout` can draw (no shared groups).
  tabs.ts  # tabStates: The strip for a clip whose sections land in `used`: in order, contextual tabs only when used. Also DEFAULT_TAB, sectionTab, pickTab.
ui/
  AgentsSection.tsx  # How an agent can edit this project alongside the user.
  ClipSection.tsx  # One section of a clip's element.
  ClipTab.tsx  # One tab of a clip by id, with its track and linked partner; nothing once the clip is gone.
  ClipTabBody.tsx  # A clip's sections of one tab, drawn as the inspector draws them.
  ClipTabSections.tsx  # The selected clip's sections of one tab, for a page without the inspector (the Sound page's Clip tab).
  ClipView.tsx  # Details of one selected clip, with its linked partner when it has one.
  CommandItem.tsx  # A command placed in the panel: its control, or a warning row saying why it can't be used.
  FieldActions.tsx  # The end of a row: what modules contributed to `fieldActions`.
  FieldFrame.tsx  # A field's row: its control, marked when the value isn't the default, and the row's end.
  FieldItem.tsx  # One value of the clip or junction with its control, or a warning row when the control isn't registered.
  FileSections.tsx  # FileSection: What the clip's file is. Also FileMetadataSection.
  InspectorHeader.tsx  # What the inspector is showing: a badge, a name and a short description.
  InspectorPanel.tsx  # The inspector: the project when nothing is selected, a selected junction, else the selected clip(s).
  InspectorSection.tsx  # A folding section of the inspector; which ones are folded lives in the inspector's view store.
  InspectorTabs.tsx  # The strip of icon tabs, each as wide as its name needs.
  InspectorTip.tsx  # A friendly hint from the seal at the bottom of the project view.
  JunctionBody.tsx  # A junction's bands: its duration and a way to remove it, then its kind's values.
  JunctionView.tsx  # Details of one junction selected on the timeline.
  JunctionsSection.tsx  # JunctionsSection: What sits on a clip's cuts: "In" on its start, "Out" on its end. Also clipJunctions.
  MultiView.tsx  # Several clips selected: what can be done with all of them at once, and which ones they are.
  OptionFields.tsx  # The values of a `PropertyTree` that aren't a clip's props (a preset's options), each drawn by the inspector control its spec names.
  PanelSection.tsx  # The built-in `section` layout: a band with its group's toggle on the left and a reset on the right.
  ProjectView.tsx  # Shown when nothing is selected: the project's canvas and how agents can join.
  PropertyPanel.tsx  # Every section of a property tree, without tabs.
  PropertySection.tsx  # One section of a panel, drawn by its section layout, each item by its control.
  ResetAction.tsx  # The built-in field action.
  ResetButton.tsx  # The arrow at the end of a row or a section's band.
  ResetRow.tsx  # A field's row that ends with its reset and nothing else, for a value that can't be keyed.
  SliderRow.tsx  # A number of its own: its name, a slider with its box, and its reset.
  SoundSection.tsx  # SoundSection: Where a clip's sound is: its track, muting that track, and what it's linked to. Also soundMember.
  SubSection.tsx  # A titled group inside a section; with a toggle, its fields are disabled while it is off.
  TabBody.tsx  # The sections of the open tab, whichever module they came from.
  TimingSection.tsx  # Where a clip sits: its track and time.
  WarningRow.tsx  # Shown in place of a control or section that can't be drawn: what is missing and why.
  clip.context.hook.ts  # A clip with its track and its linked partner, the way a panel sees it; undefined once it's gone.
  clip.panel.hook.ts  # What a clip's panel shows: every section of the clip and its linked partner, from their elements and from `inspectorSections`, grouped by tab.
  clip.values.hook.ts  # The clip with its animated values at the playhead, for showing in the panel.
  clips.live.hook.ts  # Live editing of several clips at once, for a command of their own: a slider draws on every one of them and sends one command on release.
  index.ts  # What this folder exports.
  junction.live.hook.ts  # Editing of a junction's values for the inspector's fields: input is held until the release, which runs one `junction.set` (one undo step).
  panel.warn.hook.ts  # Logs a declaration problem once per kernel (after render, not during it).
  props.live.hook.ts  # Live editing of a clip's values for the inspector's fields: drag steps redraw the preview only (no React state), the release runs one `element.setPro…
  sections.ts  # The sections the inspector adds to a clip's panel, the same way a plugin would.
  selected.clips.hook.ts  # The clips a section of several is about: the selected ones `accepts` takes, the panel's own (and its partner) when none is selected.
  several.panel.hook.ts  # useSeveralPanel: What the panel of several clips shows: the contributed sections that take several (`several`) and apply to one of them, by tab. Also SEVERAL.
  controls/
    ButtonControl.tsx  # A button that runs its command on the clip.
    ChoiceControl.tsx  # One of a few values as a segmented row (the `segmented` control), committed at once.
    ChoicesControl.tsx  # One button per value of the command's enum field (e.g. presets); a click runs it with that value.
    ColorControl.tsx  # A color (and its sibling opacity, when the spec names one): drags show live; a release, typed hex or swatch commits once and is remembered in the rec…
    ControlIcon.tsx  # The icon a control names (`icon: "Italic"`), or nothing when the name is unknown.
    FieldLabel.tsx  # The name column of a row: right-aligned, so names sit against their values.
    FieldRow.tsx  # A field's name on the left and its control filling the rest of the row.
    IconToggleControl.tsx  # A square icon button that switches a value on and off (italic, uppercase).
    NumberControl.tsx  # A number box; commits on Enter or blur.
    PaintControl.tsx  # A color or a gradient (with the sibling opacity, when the spec names one): drags show live; a release, typed hex, swatch or switch commits once, and…
    SelectControl.tsx  # One of many values in a select, committed at once.
    SliderControl.tsx  # A slider plus number box: the drag shows live in the preview, the release is one undo step.
    TextControl.tsx  # One line of words; commits on Enter or blur.
    TextareaControl.tsx  # Several lines of words: typing shows live, blur or Ctrl/Cmd+Enter commits once.
    ToggleControl.tsx  # On or off, committed at once.
    controls.icons.ts  # The icon with this name, or undefined.
    controls.range.ts  # A number control's range, step and unit in shown values (the `ui` range first, then the spec's).
    field.context.ts  # FieldInlineContext: True inside a labelled row: fields there share its label and draw only their control. Also useFieldInline.
    index.ts  # The controls the inspector ships with, contributed to `propertyControls`.
```

<!-- file-tree:end -->
