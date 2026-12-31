# timeline

Editing tracks and clips on the timeline, and the timeline panel: ruler, track headers, lanes,
clips, playhead and the toolbar (split, delete, add track, zoom).

- **Tier:** core
- **Requires:** `project`, `element` (clip labels, colors, bodies), `junction` (kind limits when
  clip edits change joined clips), `media`, `preview`
- **Contributes:** panel `timeline.panel` (bottom); clip menu entries (`timeline.menu.ts`, `timeline.clipboard.menu.ts`); keybindings `timeline.cut`, `.copy`, `.paste`, `.duplicate` (Ctrl+X/C/V/D, nothing off the Edit page), `timeline.step-back` / `.step-forward` (Left / Right, `.step-back-far` / `.step-forward-far` with Shift: the playhead by `timelineConfig.step` frames of the open composition with `stepFrames`, a held key repeating; `timeline.step.ts`), `timeline.split` (S),
  `timeline.delete` (Delete), `timeline.delete-backspace` (Backspace); with a junction selected
  they run `junction.remove` instead of deleting clips
- **Points it owns** (`timeline.points.ts`): `timelineTabs` (between the toolbar and the ruler; `composition` contributes its tabs), `timelineMenuItems` (the right-click menu; `items(at)` gets the lane and time under the click, or null), `clipActions` (a clip's double-click and right-click: `ClipMenuEntry`s with a `group` and an `order`, drawn clipboard, timing, edit, reset, composition, library, delete by `logic/menu.ts`; a right click selects the clip first, so entries act on the selection; and a `badge` drawn over the clip, where one with `-z-10` is under the others; a press on what a badge draws that it doesn't take is the clip's, a move or a trim by where the pointer is on the clip), `timelineDropHandlers` (who gets a drop first; `timeline.drop(drop)` asks them, then places it), `timelineOverlays` (id `timeline.overlays`, keyed by `id`): layers in the scrolling content, beside the playhead and outside the virtualized pages (position them with `useHeaderWidth()`, not `timelineConfig.header.width`; a flag or a mark in time goes in the row `useFlagRow()` gives; the panel marks the scrolling element `data-timeline-scroller` and the content `data-timeline-content`, exported as the selectors `timelineConfig.selectors.scroller` and `.content`: an overlay finds them with `closest()`, never by counting parents), `clipStrips` (`ClipStrip`, keyed by `id`: `order`, `height` in px, `appliesTo(clip)`, `component({ clip, selected, pxPerSecond })`, `scopes?`; a row under the lane, drawn in a box `data-strip-of` as wide as the clip. A track is that much taller, header included, while any of its clips, rendered or not, has the strip (`logic/strips.ts`). The lane itself and `data-track-id` keep `trackHeight(kind)`; a row (`data-strip-track`) counts as its track for drags, drops and presses on its empty space (`ui/lane-boxes.ts`); a move drags a clip's strips along, a trim leaves them until release), `timelineTools` (`TimelineTool`: `id`, `order`, `slot?`, `scopes?`, `component`; lowest `order` first within a slot: `start` (the default) at the left of the toolbar before Split, followed by a separator; `split` right after Split (the Sound sheet's pen beside the scissors); `end` at the right, after the peg bar and before the zoom, each followed by a separator), `timelineTrackControls` (`TimelineTrackControl`: `id`, `order`, `scopes?`, `component({ track })`; drawn on each track's header after its own buttons, lowest `order` first, through `ui/TrackControls.tsx`; the control decides itself whether it shows for a track; `sound` puts S, R and L there on the sound scope), `timelineDocks` (`TimelineDock`: `id`, `scopes?`, `component`; drawn under the tracks inside the panel; while its element carries `data-dock-yields`, the lanes' box asks for the rows above the lanes, one lane (video; audio on `"sound"`) and the 12 px scrollbar, and shrinks long before the dock does, down to those rows and the scrollbar, which always show, so a dock with its floor as `flex-basis`, a large `flex-grow` and a `max-height` takes what is left, between the two), and `timelineSnapTargets` (`TimelineSnapTarget`: `id`, `times(state, compositionId, ignore?)`, where `ignore` are the clips being dragged; extra times that clip moves, trims, drops and the ruler scrub snap to; `marker` contributes its markers, `sound` the beats it found). `useSnapCandidates()` joins `snapCandidates` with them. The ruler scrub snaps to clip edges, cuts and targets; Ctrl (Cmd) scrubs without snapping, on whole frames but for the sound scope. A `ClipActions` entry may also give a `badge` component (`{ clip, selected }`), drawn over every clip in a `pointer-events-none` layer; a child can turn pointer events back on.
- **API** (`useModule(timelineRef)`): `view` (zoom and selection, per kernel, not in history), `clipboard` (`get(actor)`/`set(actor, entry)`, per actor, never in history), `switchComposition(from, to)` (keeps zoom and scroll per composition, clears the selection), `drop(drop)` (puts something on the timeline: `timelineDropHandlers`, then the usual placement), `clipBox(id)` and `panelBox()` (screen boxes; `clipBox` works for clips no page has rendered), `onScroll`, `scrollToTime` (nothing while the time is in view; the module calls it after each of the user's `preview.seek`, so a step, Home or a jump to a key keeps the playhead in view, and a scrub or playback, which move the clock directly, don't scroll through it), `activeScope()` (the scope of the active page's timeline, for a shortcut; `keyframe`'s F9 uses it), `attachScroller`,
  `snapLine` (a vanilla store `{ at: Micros | null }`: `ui/SnapLine.tsx` draws a `bg-warning` line over the lanes there, without renders; a clip drag sets it while an edge sits on a snap candidate and clears it on release or Escape), `setSnap(scope, on)`, `setZoom`, `zoomAt(clientX, pxPerSecond)` (zoom keeping the time under a screen x, with the attached panel's own header width; Ctrl+wheel uses it), `zoomOn(time, pxPerSecond)` (keeping a time, the playhead for the zoom slider and the buttons at its ends, `timelineConfig.zoom.buttonFactor` a press), `scrollLeft()`/`setScrollLeft(px)`, `setHeaderWidth(px | null)` (the header column's width, null is `timelineConfig.header.width` = 148; `view.headerWidth`, read with `useHeaderWidth()`), `setTracksHidden(hidden)` (`view.tracksHidden`: the scroller shrinks to the rows above the lanes, `rowsAbove(scope)`, and its scrollbar; zoom and scroll stay), `selectClip` (selecting a clip selects its linked partners and clears the junction
  selection), `selectJunction(id | null)` (selecting a junction clears the clip selection;
  `view.junctionSelection`), `cutTarget(clientX, clientY)` (the cut near a point, within `timelineConfig.snap.cutPx`, for
  drops from other panels), `previewCut(preview | null)` (`view.cutPreview`: the lanes draw where a
  dragged junction would land, with its real size, name and length, and show the clips it would move
  in their new place, without touching the project). The selection is shared:
  the preview's canvas tools select through it. `dropTarget(clientX, clientY)` gives the track and
  time under a screen point, for drops from other panels (the Text tab). Exported helpers for
  modules that place their own clips: `findOverlap`, `freeTrack`, `overlapError`,
  `selectionSubject`. `CreateTiles({ panel })`: the create tiles of a side panel. `startCreateDrag`: the same press for a module's own tiles.
- **Files:**
  - `timeline.config.ts`: `timelineConfig` (exported), every number and name of the module (`header`, `rows`, `lane`, `snap`, `clip`, `junction`, `scroll`, `zoom`, `ruler`, `element`, `track`, `emptyHint`, `create`, `selectors`). `timeline.layout.ts`: `rowsAbove(scope)`, `trackHeight(kind)` and, from them, `leastLanes`, `oneLane` and `heightAboveDock` (toolbar, tabs, ruler and one whole lane, for a dock that asks for its own room), read from it.
  - `timeline.track.commands.ts` (tracks), `timeline.clip.commands.ts` (add, unlink),
    `timeline.move.commands.ts` (move one clip or several, both through `shiftClips`), `timeline.trim.command.ts` (trim), `timeline.split.commands.ts` (split, delete; what a split makes is `splitClips` in `timeline.split.ts`), `timeline.sound.ts` (`editSoundOnly`, shared by move, trim and delete, and exported for a module's own sound edit: `sound.stripSilence`), shared
    checks in `timeline.guards.ts` (`checkLayout`: the whole layout through `project`'s
    `findLayoutConflict`); `timeline.commands.ts` lists them.
  - `timeline.ripple.command.ts`, `timeline.link.command.ts`, `timeline.enable.command.ts`, `timeline.clipboard.commands.ts`; pure parts in `logic/ripple.ts` (`rippleDeleteMoves`) and `logic/paste.ts` (`clipboardEntry`, which also copies the shot groups the clips name so a cut that empties one doesn't lose its grade: paste restores any missing group before the clips land; `pastePlan`). A pasted clip following a motion path that isn't in the target composition is baked there (`bakeFollow` at its first frame, `project`): it keeps its place and stops following. Masks always come along; a `matte` stays only when its track is in the target composition and is dropped otherwise (`validate` refuses a matte naming another composition's track).
  - `timeline.junctions.ts`: what the clip commands share to keep junctions valid: `placeClips`,
    `followMove`, `rippleTrim`, `fitJunctions`, `junctionsOverlapping`, and `commitState` (writes
    a state worked out with `project`'s pure helpers as one undo step).
  - `timeline.element.command.ts`: `timeline.addElement` (`kind`, optional `props`, `start`
    (default the playhead), `duration` (3 s), `trackId`): a clip of an element without a file. No
    track: the top track of the element's first track kind with room, or a new top one (same undo
    step). Fails `element.unknown_kind`, `timeline.needs_source` (media: use `addClip`),
    `timeline.track_not_found`, `timeline.kind_mismatch`, `timeline.overlap`; `props` are checked first (`parsePatch`, and their groups against the
    target track's kind: `element.invalid_props` / `element.read_only`) before any track or clip
    is written, then stored through a nested `element.setProps` (minimized).
  - `logic/`: pure functions: overlap checks, trim clamping, snapping, geometry, the wheel's zoom
    (`zoom.ts`: `wheelZoom(deltaY)`, exported, so the keyframe graph zooms as fast), links
    (`links.ts`: `selectionSubject`; `partnersOf`/`withPartners` now live in `project`) and linked trims (`trim.ts`).
    `moving.ts`: `clipsToMove` (what a drag moves) and `fits` (whether it can land there).
    `naming.ts`: `nextTrackName(state, compositionId, kind, base?)` (exported), the name `timeline.addTrack` gives a new track (`Audio 3`: one more than the tracks of that kind), or with a `base` the first free `<base> n` (`sound` names its new recording tracks `Voice 1`, `Voice 2`…). `trackHeight(kind)` (`timeline.layout.ts`) is exported too, for an overlay that draws a lane of its own.
  - `ui/`: page-virtualized lanes (`TimelinePanel`, with `TimelineLanes` for the track rows; `panel.scroller.hook.ts` holds its scroller: visible page, attach, Ctrl+wheel zoom, media drop; `scope.hook.ts` the scope context), `clip.gesture.ts` (DOM feedback while dragging, Escape puts it back,
    one command on release), the playhead positioned by `playhead.hook.ts` without renders.
    `Ruler.tsx`: press and drag scrubs (snapped unless Ctrl/Cmd, exactly on the cut or marker; where nothing snaps, on the nearest
    whole frame, `ui/landing.hook.ts`, as a click on an empty lane, or free on the sound scope), and each move asks `preview`
    for a slice of sound (`PreviewApi.scrub`), in both scopes; the drag is `useScrubDrag()`
    (`ui/scrub.hook.ts`, exported: `(pointerdown, target) => void`, the target's left edge is time
    0), which the Sound page's Scrub tool uses over the lanes. Both carry `data-timeline-scrub`
    (`timelineConfig.selectors.scrub`, exported): a press there only chooses a time (the loop's handles sit
    on the ruler too), so the keyframe panel keeps its shortcuts. `MarksRow.tsx`: on the sound
    scope only, a 20 px row (`timelineConfig.rows.marks`) sticky under the ruler (`top: timelineConfig.rows.ruler`), a
    header-wide corner in `--muted` and a strip in `--surface` with a bottom rule in `--border`;
    it holds the loop band and the playhead's line (`PlayheadHead bare`), and takes no scrub (the
    ruler keeps it). `LoopBand.tsx`: the loop region of `preview`'s clock, on the ruler on `"all"`
    and in the marks row on `"sound"` (a band in `--on` at 15%, a bar along the
    bottom, a handle at each end); dragging a handle moves that end (`loop.gesture.ts`, DOM only,
    snapped like the scrub with the playhead as a target, Ctrl/Cmd read on each move frees it)
    and sends one `preview.setLoop` on release; Escape puts it back and sends nothing; double-clicking a handle clears the loop. Loops are made by the
    Sound page's Loop button (`sound`); one made there shows, plays and is edited on Edit too.
    Where rows sit: `rowsAbove(scope)` (`timeline.layout.ts`, exported) is the height above the
    first lane (the ruler, plus the marks row on `"sound"`), the one answer to where the lanes
    start (the folded panel's height, `sound`'s new-track take); `useFlagRow()`
    (`ui/flag.row.hook.ts`, exported) is where flags go in the panel a component sits in,
    `{ top, height }` in px from the content's top: the ruler (`0`, `timelineConfig.rows.ruler`) on `"all"`,
    the marks row (`timelineConfig.rows.ruler`, `timelineConfig.rows.marks`) on `"sound"`. `marker`'s flags use it; so will
    stage 5's problem marks and stage 6's beat ticks, plain `timelineOverlays` entries placed
    with `useFlagRow()`, so no module checks the page.
    `CreateTiles.tsx` lists every element's `create` entries for a panel; `create.gesture.ts`:
    click-or-drag on a tile (DOM ghost, no renders), a click adds at the playhead, a drop goes
    through `dropTarget` (the lane under the pointer when the element may sit there, else only the
    time).
  - `ui/edge.gesture.ts` (`startEdgeDrag`, exported): a length dragged from one edge of a clip
    (`edge`: `in` the start, `out` the end), within the clip; `onPreview` per move (direct DOM),
    `onDrop` once on release if it changed, Escape or a cancelled pointer put it back. `logic/edge.ts`
    has the length (`draggedLength`) and `handleBoxes(width, inPx, outPx, inset?)` (exported): where
    the two handles go so they never cover each other, `inset` px kept free at each edge.
    `audio`'s fades and `sound`'s Fade tool use it.
  - `junction.display.ts`: `useTrackChips(trackId)`, the chips of a track (label, icon, cut time),
    one selector per project change; `ui/JunctionChip.tsx`: the glass chip (tokens only), width
    `max(duration, 28 px)`, centered on the cut; its edges drag the duration (`ui/junction.gesture.ts`:
    DOM feedback clamped by `clampDuration(durationLimits(…))`, one `junction.set` on release).
    A chip of an unregistered kind shows muted. `TrackLane` draws only the chips in the rendered
    pages. `logic/cut.ts`: `cutAtX`.
- **Rules:** video tracks hold pictures (and text clips) only, audio tracks hold sound. Every
  command works on any clip kind; a clip without a time of its own (`followsFileTime`: text, images) trims to any
  length (`TrimLimits.sourceless`) and keeps `sourceIn` at 0 when split. An image goes on video
  tracks only and lands at the length its probe reports. Splitting copies `props` to
  each half. A clip shows its element's `display`: label, color (`var(--<token>)`) and body
  (filmstrip, waveform or none), worked out once per project change (one selector). Adding a video file creates
  its picture and, if ffprobe found sound (`mediaHasAudio`), a linked sound clip (`Clip.linkId`) on
  the first audio track with room (a new one if none). Linked clips are moved (same offset, each on
  its own track), trimmed (same edge, tightest limit), split (halves linked left/right) and deleted
  together until `timeline.unlinkClips`; if any of them can't make the change, nothing changes.
  Clips never overlap on a track except by exactly the duration of a junction joining them (or
  of the picture pair their sounds are linked to; `allowedOverlap` in `project`), and every guard
  goes through that rule: `findOverlap(…, self)`, `neighbourBounds` (a joined neighbour bounds a
  clip at its own edge, except on the edge being trimmed), `checkLayout`; move/add fail with `timeline.overlap`. Trims are clamped
  to the source media, neighbours and a one-frame minimum; clips only move between tracks of the
  same kind; a split keeps the clip's transform, composite and `follow` (its motion path, with the Progress keys), masks (`masks`, `maskOrder`) and `matte` on both halves, and its grade (`grade`, `gradeVersions`, `gradeVersion`, `gradeGroup`, cloned) with the `grade.*` key tracks; of its `motion`, each half plays its piece, so a cut never changes the picture (`splitMotion`, `project`); its `props` go to both halves, or as its element's `split` says (`splitPropsBy`); only audio tracks can be muted.
  `snapCandidates` include each junction's cut (the middle of its overlap).
- **Several clips at once:** `timeline.moveClips` (`clipIds`, `delta`) moves clips and their linked partners by one offset, each on its own track, in one undo step; they are never in each other's way. It fails like `timeline.moveClip`, changing nothing (`timeline.overlap` names the clip in the way), and with `timeline.other_composition` for clips of several compositions; it returns `moved` and `removedJunctions`. Dragging a clip of a selection of several moves what the panel's scope lists of it (`"subtitle"`: cues, `"sound"`: sounds without their pictures) plus linked partners outside `"sound"`, drawn or not. The junction chips between two clips that move go along. Only the dragged clip's edges snap, and the group stops where its first clip reaches 0. Only a clip dragged alone (with its partners) changes track. A plain press on one of several selected clips keeps the selection, and a release without a drag narrows it to that clip; a Ctrl, Cmd or Shift press that takes the clip out of the selection starts no drag. A trim is always of one clip and its partners. When a link breaks (Unlink, an agent, a `soundOnly` edit) and the selection was exactly that linked group, only its first clip, the clicked one, stays selected (`selectionAfter` in `logic/links.ts`), so the next drag moves it alone; when the link returns (undo, redo, a refused edit) its partners are selected again. A larger selection stays.
- **Junctions** (junction rules 2, 7, 10): after every clip command no junction is stale
  (`staleJunctions` is empty).
  - **Move:** a junction whose clips both moved by the same offset is kept; a different overlap
    becomes its duration if the kind's limits allow it (else `junction.invalid_duration`, nothing
    changes); touching, apart or on different tracks removes an overlapping junction, no shift
    back. The result is the clip plus `removedJunctions`.
  - **Drag validity:** a dragged clip may overlap its joined neighbour by any length the junction's
    kind accepts (`overlapAccepted` in `logic/joined.ts`: within `durationLimits`, any positive
    overlap for an unregistered kind), the same rule `timeline.moveClip` applies.
  - **Trim:** trimming a joined edge (A's end, B's start), shorter or longer, keeps the overlap:
    B's start stays where the junction needs it, and B's end, everything after it on the track and
    their partners move by the change (`rippleTrim`). The joined neighbour doesn't limit that edge
    (`trimLimits(…, edge)` / `neighbourBounds(…, rippleEdge)`); anything unlinked in the way of
    the ripple refuses the trim (`timeline.overlap`). Extending B's start is still limited by its
    source and by time 0. When a clip gets too short, the junction shrinks to the kind's new
    maximum in the same step and what follows moves later by the difference.
  - **Split:** a junction on a split clip's end moves to its right half; one on its start stays
    on the left half (same id). Inside an overlap: `junction.split_in_overlap` with `clipIds`;
    without them, those clips and their partners stay whole and the rest are split.
  - **Keys:** a clip's keys sit on its picture (`Clip.animation` in content time, `animationOrigin`). A start trim (`clampTrim`) moves `animationOrigin` to the content time at the new start, so every key stays on the same frame; an end trim changes nothing. On a speed ramp (`Clip.animation["speed.rate"]`) `clampTrim`'s file limits come from the ramp, and an end trim plays more or less of it, without `afterWrite`. A split gives both halves a copy of the curve, and the right half an origin at the cut. `speed.freezeFrame` shares `splitClips` and gets the same.
  - **Delete:** the junctions of deleted clips go too; nothing shifts. The result adds
    `removedJunctions`.
  - **Remove track:** `timeline.removeTrack` also removes the junctions of the track's clips and
    returns `removedJunctions`; if that would leave linked clips on other tracks overlapping
    (their pictures' junction is gone), it fails with `timeline.remove_joined` and changes
    nothing: remove the transitions on that track first.
  - **Unlink:** refused with `timeline.unlink_joined` while the clips' sounds overlap only
    because their pictures are joined (remove the junction first); nothing changes.
  - A junction whose kind isn't registered is kept where the rules allow and its limits are not
    checked.
  - **Ripple delete:** closes the time the deleted clips freed on each track that lost a clip: their spans minus what other clips there still cover, so a junction's overlap isn't closed twice and gaps already there stay. A linked group moves by the smallest shift among its clips on those tracks. Anything landing on another clip fails with `timeline.overlap`.
- **Clipboard:** copies keep everything set on a clip. The clipboard notes when it was filled (`copiedAt`), so `keyframe` can tell whether keys or clips were copied last. Each copied track stays together, on its track when free, else the first free one of its kind, else a new one (same undo step). Junctions aren't copied, so clips that overlapped under one land one after the other. Fails `timeline.clipboard_empty`, `timeline.clipboard_stale`, `composition.cycle`.
- **Disabled clips:** `Clip.disabled` keeps a clip's place but leaves it out of frames, sound, export and canvas picking; a transition beside it doesn't play.
- **Link:** `timeline.linkClips` undoes an unlink only: one picture and one sound of the same file, time and length, else `timeline.link_mismatch`.
- **Scopes:** `TimelinePanel({ scope })` is `"all"` (default, the editor) or `"sound"` (audio tracks only, its own base header width `timelineConfig.header.soundWidth` that never writes `view.headerWidth` but follows a module that widens it beyond `timelineConfig.header.width` (the keyframe dock), so the dock's bands line up with the lanes; `useHeaderWidth(scope?)` answers for the panel it sits in (the panel itself passes its `scope`, since it sits above its own provider); built-in Video track and Unlink buttons hidden; new tracks offered are audio). On the sound scope the panel is drawn as the prototype's exposure sheet: each header is `ui/TrackHeaderSheet.tsx` (`code`, `A1`, `A2`… by the lane's place among the listed lanes, the same numbering as the mixer's strips, in mono over two rows; the name in `font-hand`; a lettered M (`LetterToggle`, `timeline.setTrackMuted`) then the `timelineTrackControls` in scope; remove shows on hover or focus only), `timelineConfig.header.soundWidth` is 164, and the toolbar's Split, Delete and Audio track are icons alone with their name as the tooltip (`ui/ToolbarAction.tsx`: `ToolbarButton` on `"all"`, `IconButton` on `"sound"`). The editor's headers and toolbar are unchanged. Entries of `timelineTools`, `timelineDocks`, `timelineOverlays`, `timelineMenuItems` and `clipActions` take `scopes?: TimelineScopeName[]` (core type), and so does each `ClipMenuEntry`: missing means `["all"]`, so a new contribution can't reach a picture from a sound-only page. `inScope(entry, scope)` (`logic/scope.ts`) is the one filter, used by the panel, the toolbar and every clip; a clip's menu is filtered action by action and then entry by entry. `activeScope(pages, active)` gives the scope of the active page from `appPages` (`AppPage.timelineScope`, `"all"` for the editor page, null for a page that shows no timeline, like Tint, where Delete, S and `keyframe`'s F9 and Shift+J do nothing). A module's own key listener asks `useOwnShortcut()` first: a shortcut (`core`'s `isShortcut`, a held key too with `repeats`) on the page this timeline is on. Opted in to `["all", "sound"]`: `keyframe`'s mode tool, dock and badge; `audio`'s clip action, its Reset sound entry and its `audio.fades` badge; `collab.playheads`; `marker.flags`; this module's `timeline.clip` action with its Split entry only. Also the composition tabs (`timelineTabs` takes `scopes` too; switching composition changes no picture). Junction chips are drawn on `"all"` only (`JUNCTION_CHIPS` in `TrackLane`, an entry without `scopes`): a chip removes or resizes a junction, which moves later clips and their pictures. Not: copy and paste (their keys and app-menu entries resolve to nothing off the editor page, so also on a sound-only one), ripple delete, delete, unlink, speed, transform. `trackInScope` / `clipsInScope(state, clips, scope)` say what a scope lists (`"sound"`: audio tracks) and are what the panel and the keyframe panel use; `useTimelineScope()` reads the scope of the panel a component sits in. `headerWidthFor(scope, shared)` (sound: the base width, or the shared one when a module widened it) is the one header width of a panel, used by `useHeaderWidth()` and by `zoomAt`, which uses the active page's scope. `attachScroller(element, scope)` keeps one scrolling element per scope (the editor stays mounted under the Sound page, which attaches its own), and `zoomAt`, `scrollLeft`, `setScrollLeft`, `scrollToTime` and `panelBox` act on the one of the active page's scope.
- **Subtitle scope:** `TimelinePanel({ scope: "subtitle" })` (the Subtitles page) lists the video tracks that hold at least one cue and draws only the cues, the clips marked with `Clip.subtitle` (`trackInScope(track, scope, state)` and `clipInScope(clip, scope)`, `logic/scope.ts`, exported; `clipsInScope` applies both). The Video track button, Unlink and the track inserts are hidden (`kindInScope` is false for every kind), and the rows above the lanes are the ruler plus a context row of `timelineConfig.rows.context` = 44 px (`rowsAbove("subtitle")`): the panel leaves that room empty and the `subtitle` module draws the row, sticky under the ruler, as a `timelineOverlays` entry, with the exported `PlayheadHead bare` in it so the playhead line runs through. Opted in to `["all", "sound", "subtitle"]`: `timeline.clip` and its Split entry, `marker.flags`, `collab.playheads` and the composition tabs. Track headers are the editor's (only `"sound"` has its own), without the hide and remove buttons, which act on a whole track and so on clips the page never draws. Split (key, toolbar and clip menu) cuts the selected cues, else the cues under the playhead, else nothing (`playheadSplit`). Delete (toolbar and key) acts on the selected cues only, and removes no junction, since the selection is shared with the Edit page; a selection with no cue does nothing. The loop band shows (`loop={scope !== "sound"}`). Snapping is unchanged: clip edges of every track and the playhead are candidates.
- **Page panels:** `TimelinePanel({ scope, focus })` is exported for a page of its own (the Sound page). `focus` (`TrackFocus`: `selected`, `select(trackId)`, through `ui/track.focus.hook.ts`) marks a track's header (`--mark` edge), scrolls it into view when it becomes selected, and reports header clicks (not those on its buttons); the editor passes none. Snapping can be turned off per scope with `setSnap(scope, on)` (`view.unsnapped`); `useSnapCandidates()` gives nothing then, so clip drags, trims, drops, the ruler scrub and marker drags in that panel move freely. The editor has no switch and always snaps.
- **Split at the playhead:** `playheadSplit(state, at, selection, scope, compositionId)` (`logic/split.ts`, exported) is the one input of a split at the playhead (the selection, or every clip under it; on `"subtitle"` the selected cues, else the cues under it, else null for nothing): the S key, the toolbar's Split and the clip menu's Split send it (on the Sound page too).
- **Sound only:** `timeline.moveClip`, `timeline.moveClips`, `timeline.trimClip` and `timeline.deleteClips` take `soundOnly`. With it, the command acts on the named clips that sit on audio tracks only (`editSoundOnly` in `timeline.sound.ts`, through `kindInScope`): picture clips named with them (a selection holds a sound and its picture) are left alone, and naming no sound at all fails with `timeline.not_sound` (move and trim of a picture, delete of pictures only). The linked sounds are first unlinked by a nested `timeline.unlinkClips`, so the unlink and the edit are one undo step and the picture is untouched. An unlink that fails (`timeline.unlink_joined`, its message sending you to the Edit page to remove the transition) fails the command unchanged. The first such unlink of a session (`view.soundUnlinkTold`) shows "Sound unlinked from its picture". `timeline.splitAt` has no flag: a cut changes no picture. `sound.stripSilence` (`sound`) runs its edits inside `editSoundOnly` the same way. The panel's Delete button, the Delete and Backspace keys (scope from the active page; on a sound scope a selected junction is not removed) and the clip gestures (scope of the panel; the picture doesn't follow the drag) send `soundOnly` on a `"sound"` scope. MCP tools keep today's behaviour unless the caller passes it.
- **Not yet:** markers, groups, magnetic main track. A press near the playhead's head doesn't move it; Ctrl+Z during a clip drag or a stretch undoes an older edit without showing it.

| Command                     | MCP tool                      |
| --------------------------- | ----------------------------- |
| `timeline.addTrack`         | `timeline_add_track`          |
| `timeline.removeTrack`      | `timeline_remove_track`       |
| `timeline.addClip`          | `timeline_add_clip`           |
| `timeline.addElement`       | `timeline_add_element`        |
| `timeline.moveClip`         | `timeline_move_clip`          |
| `timeline.moveClips`        | `timeline_move_clips`         |
| `timeline.trimClip`         | `timeline_trim_clip`          |
| `timeline.splitAt`          | `timeline_split`              |
| `timeline.deleteClips`      | `timeline_delete_clips`       |
| `timeline.unlinkClips`      | `timeline_unlink_clips`       |
| `timeline.linkClips`        | `timeline_link_clips`         |
| `timeline.rippleDelete`     | `timeline_ripple_delete`      |
| `timeline.setClipsDisabled` | `timeline_set_clips_disabled` |
| `timeline.copyClips`        | `timeline_copy_clips`         |
| `timeline.cutClips`         | `timeline_cut_clips`          |
| `timeline.pasteClips`       | `timeline_paste_clips`        |
| `timeline.duplicateClips`   | `timeline_duplicate_clips`    |
| `timeline.setTrackMuted`    | `timeline_set_track_muted`    |
| `timeline.setTrackHidden`   | `timeline_set_track_hidden`   |

The panel is an animator's exposure sheet: a peg bar in the toolbar's free space (`ui/PegBar.tsx`, decoration, hidden when that space is under 340px), and rows as a repeating background on each lane, so no page gains elements. The selected clip is a red pencil outline (`outline`, not a shadow), and a junction a long red X.

Hovering the gap above, between or below the track headers offers a new track right there (`ui/TrackInsert.tsx`, `timeline.addTrack` with `index`): video among the video tracks, audio among the audio ones, both where they meet. `timeline.addTrack` keeps video above audio whatever the index. The gaps have no height, so lanes and hit tests don't move.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Timeline module: tracks and clips editing (commands + UI).
junction.display.ts  # The chips of a track's junctions, worked out once per project change with one selector: the selector returns a string of what the chips show (stable…
timeline.clip.commands.ts  # addClip: Places a media item on the timeline. Also unlinkClips.
timeline.clipboard.commands.ts  # copyClips: Copies clips and their linked clips to your own clipboard. Also cutClips, pasteClips, duplicateClips.
timeline.clipboard.menu.ts  # clipboardMenu: Clipboard entries of a clip's menu. Also pasteMenu, clipboardKeys, clipboardMenuItems.
timeline.commands.ts  # Every command the timeline registers: tracks (`timeline.track.commands.ts`) and clips (add and unlink in `timeline.clip.commands.ts`, move, trim and…
timeline.config.ts  # The numbers and names the timeline's panel, gestures and commands work with.
timeline.element.command.ts  # Adds a clip of an element without a source file (text, a plugin's element).
timeline.enable.command.ts  # Turns clips off and on: an off clip stays on the timeline but isn't seen or heard.
timeline.guards.ts  # time: Input schema for a time on the timeline. Also requireClip, requireTrack, targetComposition, requireSameComposition, mediaDuration, namePair, overlapError, checkLayout.
timeline.junctions.ts  # junctionKindOf: The kernel's junction kinds; a kind no loaded module registers is undefined (junction rule 7). Also placeClips, followMove, fitJunctions, rippleTrim, junctionsOverlapping, commitState.
timeline.layout.ts  # rowsAbove: Height of the rows above the first lane, in px: the ruler, plus the marks row on a sound-scope timeline. Also trackHeight, leastLanes, oneLane, heightAboveDock.
timeline.link.command.ts  # Links a picture and its sound again: the opposite of `timeline.unlinkClips`.
timeline.mcp.ts  # Every timeline edit is available to agents, with the same rules as the UI.
timeline.menu.ts  # The entries of a clip's menu that the timeline's own commands run.
timeline.module.ts  # Tracks and clips editing: commands, tools and the timeline panel.
timeline.move.commands.ts  # moveClip: Moves a clip in time and, optionally, to another track of the same kind. Also moveClips.
timeline.points.ts  # timelineOverlays: Layers over the lanes (collaborators' playheads). Also timelineTabs, timelineMenuItems, timelineDropHandlers, clipActions, clipStrips, timelineTools, timelineSnapTargets, timelineDocks, +1.
timeline.ref.ts  # Handle of the timeline module: pass it to `require` / `useModule`.
timeline.ripple.command.ts  # Deletes clips and closes the time they freed on their tracks.
timeline.sound.ts  # Runs an edit that, with `soundOnly`, leaves pictures alone.
timeline.split.commands.ts  # splitAt: Splits clips in two at a time. Also deleteClips, withoutClips, removeClips.
timeline.split.ts  # splitClips: `state` with the clips split at a time: the right halves stay linked, junctions are kept. Also splitPropsBy.
timeline.step.ts  # The arrow keys: the playhead steps by frames of the open composition, further with Shift.
timeline.store.ts  # Creates the timeline view state (zoom and selection) of one kernel.
timeline.track.commands.ts  # addTrack: Adds an empty track at `index`; without one, video goes on top and audio at the bottom. Also removeTrack, setTrackMuted, setTrackHidden.
timeline.trim.command.ts  # Moves one edge of a clip.
timeline.types.ts  # Types: Scoped, TimelineViewState, TrackFocus, TimelineLane, CutPreview, TrimEdge, DragEdge, EdgeDragOptions, +33.
logic/
  cut.ts  # The cut (two clips touching, or overlapping by their junction) on a track within `tolerancePx` of a lane x coordinate (0 is time 0), or undefined.
  drop.ts  # The lane under a screen point and the time there (never before 0), or null.
  edge.ts  # A length dragged from one edge of a clip, and where the two handles that drag such lengths sit.
  geometry.ts  # timeToPx: Converts a timeline time to a horizontal pixel offset at the given zoom. Also pxToTime, rulerStep.
  joined.ts  # Whether `left` and `right` (same track, `left` first) may overlap by `overlap` after a move, the way `timeline.moveClip` decides: the current junctio…
  links.ts  # selectionSubject: The one clip a selection is about: the only selected clip, or the first one when the selection is exactly one linked group (a video's picture and sou… Also selectionAfter, linkPair, sameTiming.
  menu.ts  # A clip's menu entries from any module, in the menu's order.
  moving.ts  # clipsToMove: What a drag on `clipId` moves: the clip first, then the rest of the selection when the clip is in it, then their linked partners. Also fits.
  naming.ts  # The name of a new track of `kind` in a composition: `Video n` / `Audio n`, n being one more than the tracks of that kind.
  paste.ts  # pastePlan: Where a paste lands: everything from one track stays together, on the track it came from when that is in `composition` and free, else on the first fr… Also clipboardEntry.
  placement.ts  # minClipDuration: Smallest clip length allowed: one frame at the composition's frame rate. Also findOverlap, freeTrack, trackEnd, sortClipIds, neighbourBounds, clampTrim, snapTime, snapSpan, +2.
  ripple.ts  # What moves when clips are ripple deleted: on each track that loses a clip, what follows moves back by the time the deleted clips freed (what another…
  scope.ts  # inScope: Whether an entry shows in a scope. Also activeScope, kindInScope, clipInScope, trackInScope, clipsInScope, headerWidthFor.
  split.ts  # What a split at the playhead cuts: the selected clips, or every clip under the playhead when nothing is selected.
  strips.ts  # The strips that apply to any clip of a track, in the order given.
  trim.ts  # trimLimits: The limits a trim of `clip` is clamped to: source length, one frame, neighbours. Also MediaDurationOf, linkedTrimEdge.
  zoom.ts  # How many times closer a wheel's `deltaY` zooms: over 1 when it turns up.
ui/
  ClipBody.tsx  # The picture under a clip's name: a filmstrip, a waveform, or nothing (text).
  CreateTiles.tsx  # The create tiles of one side panel: every element's `create` entries for `panel`.
  CutPreviewMark.tsx  # Where a junction dragged over a cut will land: the chip at its real size and a tag with its name and length.
  JunctionChip.tsx  # A long pencil X across a cut, as on film stock.
  LoopBand.tsx  # The loop region on the ruler: a tinted band with a handle at each end.
  MarksRow.tsx  # The marks row under the ruler, on a sound-scope timeline: the loop band sits here, and overlays put their flags here through `useFlagRow` (markers).
  PegBar.tsx  # The peg bar that holds an animator's sheet: two slots and a round hole.
  Playhead.tsx  # Playhead: The playhead line across the lanes (its head is drawn by the ruler; on the Sound page the marks row under the ruler draws a bare `PlayheadHead`, so t… Also PlayheadHead.
  Ruler.tsx  # Time ruler.
  SnapLine.tsx  # The line over the lanes where a drag snaps (`snapLine`), moved without React renders.
  StripRow.tsx  # One clip strip's row under a lane: a box under each of the given clips it applies to.
  TimelineClip.tsx  # One clip on a lane.
  TimelineLanes.tsx  # The rows of the timeline panel: an insert point, then a header and a lane for each track.
  TimelinePanel.tsx  # The timeline panel.
  TimelineToolbar.tsx  # Edit actions and zoom, with the tools modules add at the start and at the end (`slot`).
  ToolbarAction.tsx  # An action of the timeline's toolbar: the icon and its word on the editor (`ToolbarButton`), the icon alone with `label` as its tooltip on the sound s…
  TrackButton.tsx  # A small icon button in a track header.
  TrackControls.tsx  # The controls modules put on a track's header (`timelineTrackControls`) in this scope, by `order`.
  TrackHeader.tsx  # Name and controls of a track.
  TrackHeaderSheet.tsx  # A track header as an exposure sheet draws it (the sound scope): its code (`A1`) over two rows, the name in hand, then M and the controls modules add…
  TrackInsert.tsx  # A gap in the track headers.
  TrackLane.tsx  # A track's lane and the strip rows under it: holds its clips, accepts media drops, and seeks on empty clicks, on the lane or a row.
  ZoomSlider.tsx  # Timeline zoom, around the playhead (Ctrl + wheel zooms too, around the pointer): a slider between two buttons that zoom by a step.
  clip.gesture.ts  # startClipGesture: Runs a move or trim gesture on a clip element. Also offsetIn, gestureMode.
  create.gesture.ts  # Tracks a press on a create tile: a click calls `onClick`, a drag shows a ghost labelled `label` under the pointer (plain DOM, no React renders) and c…
  edge.gesture.ts  # Drags a length from an edge of a clip.
  flag.row.hook.ts  # Where flags go in the panel this component sits in, in px from the top of the timeline's content: the ruler on the editor's timeline, the marks row u…
  header.width.hook.ts  # Width of the track header column in px: where time 0 starts in the timeline's content.
  index.ts  # What this folder exports.
  junction.gesture.ts  # startJunctionDrag: Runs a duration drag on one edge of a chip. Also chipBox.
  landing.hook.ts  # Where a press at a time that snapped to nothing puts the playhead: on the nearest whole frame, as the arrow keys do, so what is keyed there sits on a…
  lane-boxes.ts  # Screen boxes of the timeline lanes rendered under `root`, and of the clip strip rows under them, which count as their track.
  loop.gesture.ts  # Dragging one end of the loop: `place` shows the range through the DOM on every move (the end snapped to `candidates` within `threshold`, unless Ctrl…
  panel.scroller.hook.ts  # What the timeline panel does with its scrolling element: finds the visible page (only a change of page renders), registers the element with the timel…
  playhead.hook.ts  # Keeps an element at the playhead's x (plus `offset` px), imperatively, so playback causes no React renders.
  scope.hook.ts  # TimelineScopeProvider: Provided by `TimelinePanel`: everything inside it reads the panel's scope with `useTimelineScope`. Also useTimelineScope, useOwnShortcut.
  scrub.hook.ts  # Starts a scrub drag: the playhead follows the pointer, snapping to clip edges, cuts and markers unless Ctrl (Cmd) is held.
  snap.hook.ts  # What drags snap to: clip edges, cuts and the playhead, plus every module's snap targets.
  track.focus.hook.ts  # TrackFocusProvider: Provided by `TimelinePanel` when its page keeps a track in focus. Also useTrackFocus.
```

<!-- file-tree:end -->
