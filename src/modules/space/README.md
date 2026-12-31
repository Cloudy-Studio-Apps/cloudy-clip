# space

Clips as cards in 3D: the inspector's **3D** section turns a picture (Turn), tilts it (Tilt) and moves
it farther or closer (Depth). The values can be keyed like any other.

- **Tier:** feature
- **Requires:** `project`, `element`, `preview`, `timeline`, `inspector`, `transform`
- **Contributes:** shared group `space` (`sharedGroups`), supported by media, text, sticker, solid and
  composition clips, on video tracks; overlay `space.turn` (`previewOverlays`), the turn handle
- **API:** none
- **Files:** the group stores `clip.space`, removed while all three are 0. Where a turned card lands is
  `spacePlace` of `project`. Split and Freeze frame carry it through `sharedValues`; a composition
  resize with `scale` scales Depth by the height's ratio.
- **Points it owns:** none
- **Not yet:** a camera

Turn above 0 brings the right edge closer, Tilt above 0 takes the top edge away, Depth above 0 is
farther. Turn and Tilt are stored in (−180, 180]; keys may go on by whole turns.

**The turn handle** sits outside the bottom of the selected picture's box, opposite the rotate handle.
The card follows the pointer: dragging right lowers Turn (the left edge comes closer), dragging down
lowers Tilt (the top comes closer), 0.5° per screen px, and Shift snaps the angles to 15°. The arrow keys
do 5° a press (with a modifier they are the editor's). It edits the clip's own values at the playhead
(never what motion adds), live, through `usePropsLive`; the release is one `element.setProps` with only
the angles that changed, and Escape puts them back. A keyed angle goes on past a half turn, so its key
doesn't spin back; an unkeyed one is stored in (−180, 180]. It hides while another tool has the box
hidden or the canvas, while the preview draws flat, and when its point is behind the viewer.

There are no commands or tools of its own: agents use `element_set_props`
(`{ "space": { "turn": 30 } }`), `element_reset_props` and the keyframe tools (`space.turn`,
`space.tilt`, `space.depth`).

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Space module: clips that turn, tilt and move in depth.
space.config.ts  # The numbers of the space module.
space.group.ts  # A card in 3D: Turn (positive brings the right edge closer) and Tilt (positive takes the top edge away) in degrees, and Depth (positive is farther) in…
space.module.ts  # Clips as cards in 3D: the `space` shared group (Turn, Tilt, Depth), edited with `element.setProps` and keyed like any other field, and the turn handl…
space.ref.ts  # Handle of the space module: pass it to `require` / `useModule`.
space.types.ts  # Types of the space module.
logic/
  turn.ts  # A drag of the turn handle as a clip's turn and tilt.
ui/
  TurnHandle.tsx  # The handle outside the bottom of the selected picture's box: drag it, or press the arrow keys, to turn and tilt the card.
  TurnOverlay.tsx  # The turn handle over the preview frame, on the picture that has the canvas box, when its element can turn in space.
  index.ts  # What this folder exports.
  turn.gesture.ts  # Drags the turn handle: live values while it moves, one command on release, Escape puts them back.
```

<!-- file-tree:end -->
