import {
  appMenuItems,
  appPages,
  defineModule,
  keybindings,
  layoutPanels,
  LOCAL_ACTOR,
  pagesRef,
} from "@/core";
import { removeJunction } from "@/modules/junction";
import { partnersOf, projectRef } from "@/modules/project";
import { previewRef, seek } from "@/modules/preview";
import {
  addClip,
  addElement,
  addTrack,
  deleteClips,
  splitAt,
  timelineCommands,
} from "./timeline.commands";
import { timelineMcpTools } from "./timeline.mcp";
import {
  clipboardKeys,
  clipboardMenu,
  clipboardMenuItems,
  pasteMenu,
} from "./timeline.clipboard.menu";
import { selectionAfter } from "./logic/links";
import { activeScope, clipInScope } from "./logic/scope";
import { playheadSplit } from "./logic/split";
import { clipMenu } from "./timeline.menu";
import { clipActions, timelineDropHandlers, timelineMenuItems } from "./timeline.points";
import { timelineRef } from "./timeline.ref";
import { stepKeys } from "./timeline.step";
import { createTimelineView } from "./timeline.store";
import { TimelinePanel } from "./ui";
import { laneBoxes } from "./ui/lane-boxes";

/** Tracks and clips editing: commands, tools and the timeline panel. */
export const timelineModule = defineModule({
  ref: timelineRef,
  name: "Timeline",
  tier: "core",
  requires: ["project", "element", "junction", "media", "preview"],
  commands: timelineCommands,
  mcpTools: timelineMcpTools,
  setup(ctx) {
    const { store: project, view: compositions } = ctx.require(projectRef);
    // What the active page's timeline may edit (`AppPage.timelineScope`); null when it shows none.
    const scope = () =>
      activeScope(ctx.points.get(appPages), ctx.require(pagesRef).store.getState().active);
    const timeline = createTimelineView(
      (id) => partnersOf(project.getState(), id).map((c) => c.id),
      laneBoxes,
      () => project.getState(),
      scope,
    );
    const { view } = timeline;
    timeline.drop = (drop) => {
      if (ctx.points.get(timelineDropHandlers).some((handler) => handler.handle(drop))) return;
      const { item, start, trackId } = drop;
      const at = { ...(start !== undefined && { start }), ...(trackId && { trackId }) };
      if (item.type === "action") item.place(at);
      else if (item.type === "element") {
        const { kind, props, duration } = item;
        void ctx.bus.run(addElement, { kind, props, duration, ...at });
      } else if (item.type === "media") {
        void ctx.bus.run(addClip, { mediaId: item.id, ...at });
      }
    };
    let shown = compositions.openFor(LOCAL_ACTOR);
    const followOpen = () => {
      const next = compositions.openFor(LOCAL_ACTOR);
      if (next === shown) return;
      timeline.switchComposition(shown, next);
      shown = next;
    };
    ctx.onDispose(compositions.store.subscribe(followOpen));
    ctx.onDispose(project.subscribe(followOpen));
    // A step, Home or a jump to a key is a `preview.seek` of the user: the view goes along. A scrub
    // and playback move the clock directly, so neither gets here.
    ctx.onDispose(
      ctx.bus.onExecuted(({ commandId, actor, result }) => {
        if (commandId !== seek.id || actor !== LOCAL_ACTOR || !result.ok) return;
        timeline.scrollToTime(ctx.require(previewRef).playback.getTime());
      }),
    );
    ctx.contribute(layoutPanels, {
      id: "timeline.panel",
      title: "Timeline",
      slot: "bottom",
      component: TimelinePanel,
    });

    ctx.contribute(
      clipActions,
      clipMenu(ctx, view, () => scope() ?? "all"),
      clipboardMenu(ctx, timeline),
    );
    ctx.contribute(timelineMenuItems, pasteMenu(ctx, timeline));
    ctx.contribute(keybindings, ...clipboardKeys(ctx, view), ...stepKeys(ctx, scope));
    ctx.contribute(appMenuItems, ...clipboardMenuItems());

    const deleteSelection = () => {
      // On a page with no timeline nobody would see the clips go.
      if (scope() === null) return null;
      const { selection: picked, junctionSelection: junctionIds } = view.getState();
      const subtitle = scope() === "subtitle";
      // The selection is shared with the Edit page: on the Subtitles page only cues are deleted.
      const { clips } = project.api.getState();
      const clipIds = subtitle
        ? picked.filter((id) => clips[id] !== undefined && clipInScope(clips[id], "subtitle"))
        : picked;
      // On a sound-only page a delete leaves pictures alone: no junction goes, and the sound of
      // linked clips is deleted without its picture.
      const soundOnly = scope() === "sound";
      if (junctionIds.length > 0 && !soundOnly && !subtitle) {
        return { command: removeJunction.id, input: { junctionIds } };
      }
      if (clipIds.length === 0) return null;
      return { command: deleteClips.id, input: { clipIds, ...(soundOnly && { soundOnly }) } };
    };
    ctx.contribute(
      keybindings,
      {
        id: "timeline.split",
        key: "s",
        resolve: () => {
          const shown = scope();
          if (shown === null) return null;
          const input = playheadSplit(
            project.getState(),
            ctx.require(previewRef).playback.getTime(),
            view.getState().selection,
            shown,
            compositions.openFor(LOCAL_ACTOR),
          );
          return input && { command: splitAt.id, input };
        },
      },
      { id: "timeline.delete", key: "delete", resolve: deleteSelection },
      { id: "timeline.delete-backspace", key: "backspace", resolve: deleteSelection },
    );
    const addTrackEntry = (kind: "video" | "audio", label: string, order: number) => ({
      id: `timeline.add-${kind}`,
      menu: "Tracks",
      label,
      order,
      enabled: () => compositions.openFor(LOCAL_ACTOR) !== null,
      run: () => void ctx.bus.run(addTrack, { kind }),
    });
    ctx.contribute(
      appMenuItems,
      {
        id: "timeline.split",
        menu: "Edit",
        label: "Split",
        order: 30,
        keybinding: "timeline.split",
      },
      {
        id: "timeline.delete",
        menu: "Edit",
        label: "Delete",
        order: 40,
        keybinding: "timeline.delete",
      },
      addTrackEntry("video", "Add video track", 10),
      addTrackEntry("audio", "Add audio track", 20),
    );

    // Drop selected clips and junctions that no longer exist (deleted, undone, removed by an agent),
    // and keep a selected clip with its partners as its link breaks and returns.
    const offProject = project.subscribe((state, previous) => {
      const { selection, junctionSelection } = view.getState();
      if (state.clips !== previous.clips) {
        const next = selectionAfter(previous, state, selection);
        const same = next.length === selection.length && next.every((id) => selection.includes(id));
        if (!same) view.setState({ selection: next });
      }
      if (state.junctions !== previous.junctions) {
        const kept = junctionSelection.filter((id) => state.junctions[id]);
        if (kept.length !== junctionSelection.length) view.setState({ junctionSelection: kept });
      }
    });
    return { api: timeline, dispose: offProject };
  },
});
