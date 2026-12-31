/**
 * Inspector module: the right column with details of the project or the selected clips. A clip's
 * panel is generated from its element; modules add controls and section layouts.
 * @module inspector
 */
export type {
  ClipsLive,
  ClipsLiveDeps,
  CommandControlProps,
  FieldAction,
  FieldActionProps,
  FieldControlProps,
  InspectorApi,
  InspectorContext,
  InspectorMember,
  InspectorSectionItem,
  InspectorTab,
  InspectorView,
  InspectorViewState,
  OptionFieldsProps,
  PanelSubject,
  PropertyControl,
  PropsLive,
  RecentColors,
  SectionLayout,
  SectionLayoutProps,
  SectionReset,
} from "./inspector.types";

/**
 * What a panel is made of: controls and section layouts an element can use, the tabs, sections of
 * a clip that aren't its element's properties, and the actions at the end of a field's row.
 */
export {
  fieldActions,
  inspectorSections,
  inspectorTabs,
  propertyControls,
  sectionLayouts,
} from "./inspector.points";
/** Live editing of a clip's values: preview while dragging, one `element.setProps` on release. */
export { usePropsLive } from "./ui/props.live.hook";
/** Live editing of several clips at once through a command of one's own: preview, one commit, drop. */
export { useClipsLive } from "./ui/clips.live.hook";
/** The selected clips a section of several is about, those a test accepts; else the panel's own. */
export { useSelectedClips } from "./ui/selected.clips.hook";
/** A clip with its animated values at the playhead; the clip itself when nothing is keyed. */
export { useClipAtPlayhead } from "./ui/clip.values.hook";
/** A label on the left and a control filling the row, for custom controls. */
export { FieldRow } from "./ui/controls/FieldRow";
/**
 * The values of a `PropertyTree` drawn with the inspector's controls, for values that aren't a
 * clip's props (a preset's options); `live` gets the whole object.
 */
export { OptionFields } from "./ui/OptionFields";
/** A field's row that ends with its reset, marked while its value isn't the default. */
export { ResetRow } from "./ui/ResetRow";
/** A number of its own: its name, a slider with its box, and its reset. */
export { SliderRow } from "./ui/SliderRow";
/** A collapsible group of fields, for custom section layouts. */
export { InspectorSection } from "./ui/InspectorSection";
/**
 * The selected clip's sections of one tab (`tab`), drawn as the inspector draws them, for a page
 * that has no inspector; `noClip` shows when no single clip is selected, `noSections` when the
 * clip has nothing in that tab.
 */
export { ClipTabSections } from "./ui/ClipTabSections";
/** The member of a clip that carries sound, when one does. */
export { soundMember } from "./ui/SoundSection";
/** Every section of a property tree without tabs: `subject`, `source`, `values`, `live`, `renderCommand?`. */
export { PropertyPanel } from "./ui/PropertyPanel";
/** Live editing of one subject's values from `{ preview, read, commit }`; `dispose()` clears the preview. */
export { createPropsLive } from "./logic/live";
/** A kind's properties as a layout source (no shared groups), for `PropertyPanel`. */
export { layoutSourceOf } from "./logic/source";
/** Builds a patch that sets a value at a dotted path. */
export { pathPatch } from "./logic/paths";
/** Module definition, loaded by the app shell. */
export { inspectorModule } from "./inspector.module";
/** Handle for `require(inspectorRef)` / `useModule(inspectorRef)`. */
export { inspectorRef } from "./inspector.ref";
