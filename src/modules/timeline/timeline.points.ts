import { definePoint } from "@/core";
import type {
  ClipActions,
  ClipStrip,
  TimelineDropHandler,
  TimelineMenuItems,
  TimelineDock,
  TimelineOverlay,
  TimelineSnapTarget,
  TimelineTabs,
  TimelineTool,
  TimelineTrackControl,
} from "./timeline.types";

/** Layers over the lanes (collaborators' playheads). The timeline panel reads them. */
export const timelineOverlays = definePoint<TimelineOverlay>("timeline.overlays", {
  keyOf: (overlay) => overlay.id,
});

/** What sits between the toolbar and the ruler (the composition tabs). The timeline panel reads it. */
export const timelineTabs = definePoint<TimelineTabs>("timeline.tabs", {
  keyOf: (tabs) => tabs.id,
});

/** Entries of the timeline's right-click menu. The timeline panel reads them. */
export const timelineMenuItems = definePoint<TimelineMenuItems>("timeline.menuItems", {
  keyOf: (entry) => entry.id,
});

/** Who gets a drop before the timeline, in order. The timeline's `drop` reads them. */
export const timelineDropHandlers = definePoint<TimelineDropHandler>("timeline.dropHandlers", {
  keyOf: (handler) => handler.id,
});

/** What modules do with a clip: double-click and right-click. Each clip reads them. */
export const clipActions = definePoint<ClipActions>("timeline.clipActions", {
  keyOf: (actions) => actions.id,
});

/** Rows under the clips they apply to, by `order`. The timeline's lanes read them. */
export const clipStrips = definePoint<ClipStrip>("timeline.clipStrips", {
  keyOf: (strip) => strip.id,
});

/** Tools in the timeline's toolbar, by `slot` and `order`. The toolbar reads them. */
export const timelineTools = definePoint<TimelineTool>("timeline.tools", {
  keyOf: (tool) => tool.id,
});

/** Times that moves, trims and the ruler scrub snap to (markers). The timeline reads them. */
export const timelineSnapTargets = definePoint<TimelineSnapTarget>("timeline.snapTargets", {
  keyOf: (target) => target.id,
});

/** Strips under the tracks. The timeline panel reads them. */
export const timelineDocks = definePoint<TimelineDock>("timeline.docks", {
  keyOf: (dock) => dock.id,
});

/** Controls on a track's header (solo, record-arm), by `order`. Each track header reads them. */
export const timelineTrackControls = definePoint<TimelineTrackControl>("timeline.trackControls", {
  keyOf: (control) => control.id,
});
