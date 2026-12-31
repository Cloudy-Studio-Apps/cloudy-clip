# transform

Placing pictures (video and text) in the frame, like CapCut on the surface and After Effects
underneath: click a picture in the preview to select its clip, drag it to move (snapping to the
frame's center lines), drag a corner to scale, a side to stretch that axis (dragging past the pivot
flips it), the handle on top to rotate (Shift snaps to 15°), and Alt+drag the crosshair to move the pivot
(the picture stays put: `x`/`y` follow the pivot; a plain drag on it moves the picture). Moving snaps
the pivot to the center lines, as After Effects snaps the anchor. Scale, stretch and rotation turn about the
pivot. Escape during a drag puts the picture back, and so does a drag the system cancels (`pointercancel`). Click empty space to deselect. All of it works the same on
a clip that turns, tilts or moves in depth (a card, see Cards).

- **Tier:** feature
- **Requires:** `project`, `element` (picture sizes and fits), `media` (picture sizes), `fonts` (re-measure text when a font loads), `preview`, `timeline` (the selection), `pages` (tools have the preview draw flat only while the editor shows)
- **Contributes:** Flip horizontally, Flip vertically and Reset transform in a clip's menu (`transform.menu.ts`, video tracks only); shared groups `transform` and `composite` (`sharedGroups`, their sections in every element's panel
  on video tracks); preview overlays `transform.overlay` and `transform.flat` (`ui/FlatNote.tsx`: "Shown flat while you edit", while a tool has the preview draw flat and a clip in space is on screen)
- **Points it owns:** `canvasMoves`, who takes over a plain drag of a picture on the canvas (`path`: a clip on a path goes along it). The overlay asks each one, in order, before it starts a `move`; the first whose `start` returns true has the drag. With Shift nobody is asked, and the picture moves by itself. Whoever takes it draws the picture and its box through the press's `show(transform)`, with no React renders, as the overlay's own drags do.
- **API:** `hideBox(owner, hidden)` and `boxHidden` (a store of `{ owners }`): the overlay draws no box while any owner hides it, so another canvas tool (`mask`, `automask`, `path`) can put its own there. A press on a picture still selects and moves it, unless that tool covers the frame. `takeCanvas(owner, taken)` and `canvasTaken` (the same kind of store) say who works on the canvas now: a tool that draws, picks or types there (`text`'s editor, a selected mask, drawing a mask or a path, adding clips to a path, picking an auto mask; `useTakeCanvas(owner, active?, { flatFor? })` in its component; while the clip `flatFor` is in space the preview also draws flat in the editor, active or not, and a flat one asks for nothing) and any drag of a picture, until its command is done (`transform`). What only informs over the frame hides then (`motion`'s steps). It is not `hideBox`: a path that is only selected hides the box and takes nothing, and typing takes the canvas with the box still there. Also exports `useVisibleLayers()` (right from its first render, so a tool mounted on demand sees the layers at once), `useLayerMoves(move)`, `useLayerReader()` (see While it plays) and `VisibleLayer`, and `toFramePoint` and `pickLayer` (a screen point in the frame's output pixels, the top-most layer whose picture shows there) for a page's own picking (the Subtitles page), `shownPoint` (where a point of a layer's flat frame shows, for marks drawn over a clip), `slideDelta` (how far `x` and `y` go for a drag), and `pictureSource` (the size of a clip's picture before its transform). For another module's box: `SelectionBox` (its handles carry `data-side`, a `BoxSide`; `transform` is only for the pivot), `applyBox`, `boxPoints`, `outwards` and `handleStyle` (to place one more handle on a clip's box: its parts in % of the frame, which way is out at a side, and the CSS of an absolute element that far out), the math of its handles (`scaleTransform`, `stretchTransform`, `rotateTransform`, each about a point) and `transformConfig`. `pressBox(event)` hands a press on something drawn over the selected picture's box to the part of the box under the pointer, and `pressPicture(event)` one on something drawn over the pictures to the overlay, which takes the top-most picture there.
- **Files:**
  - `transform.config.ts`: `transformConfig`, the gestures' numbers and the ranges of the transform properties.
  - `transform.props.ts`: `angleProp(label?)` and `offsetProp(label)`, how an angle and an offset are declared; exported for other groups that place a clip.
  - `transform.group.ts`: `transformGroup`, the shared group `transform` stored at
    `Clip.transform`, the After Effects model: `x`, `y` (where the pivot sits, output px from the
    frame center, ±100000), `scale` (0–20, shown as %; a corner drag and the slider stop at 0.01), `scaleX`, `scaleY` (Width and Height
    on top of `scale`, −20…20, shown as %; negative is flipped on that axis), `rotation` (degrees,
    brought into (-180, 180] by `normalize`), `pivotX`, `pivotY` (the pivot in the picture, a
    fraction of its size from its center, ±10, shown as %: −50% is the left or top edge). Scale,
    stretch and rotation happen about the pivot; with the pivot at its default, `x`/`y` are the
    picture's center. Typing a pivot value moves the picture (as After Effects' Anchor Point
    field); only the canvas crosshair keeps it still. Missing means fitted and centered
    (`IDENTITY_TRANSFORM`); `element.setProps` removes it when the values are back to that.
    Applies only on video tracks (a patch for a clip on an audio track fails with
    `element.invalid_props`). Its section, in the Video tab: Position (X, Y), Scale, Stretch
    (Width, Height), Rotation, Pivot (X, Y), and Flip (Horizontal, Vertical: `transform.flip`
    through the `choices` control); the band's reset does what `transform.reset` does.
  - `transform.composite.group.ts`: `compositeGroup`, the shared group `composite` stored at `Clip.composite`: `mode` (one of `BLEND_MODES`) and `opacity` (0–1, shown as %). Missing means Normal at 100%, and `element.setProps` removes it when the values are back to that. An element opts in with `composite: true` in `supports`; all five picture elements do. Applies only on video tracks. Its section, in the Video tab, sits right under Transform (order 910). The engine draws it.
  - `transform.commands.ts`: `transform.reset` (`clipIds`): drops `Clip.transform` and the key tracks under `transform.`, one undo step. `transform.flip` (`clipIds`, `axis`: `horizontal` | `vertical`): negates `scaleX` or `scaleY` (the effective value, so a clip with none stored becomes −1) and every key of `transform.scaleX` / `transform.scaleY` with its curve (`scaleTrack`), so the whole clip mirrors, one undo step; `transform.clip_not_found`, `transform.not_picture` (not on a video track).
  - `logic/`: pure parts: `picking.ts` (`pickLayer`, the hit test of rotated pictures and cards; one squashed to zero width or height isn't hit; `shownPoint`), `slide.ts` (`slideDelta`), `box.ts` (where the box's parts show), `gestures.ts`
    (move/scale/rotate math about the pivot, snapping; `stretchTransform`: one axis, in the
    picture's own axes from the pivot, sign flips past it; `pivotTransform`: moves the pivot and
    `x`/`y` together so the picture stays), `layers.ts` (which pictures are on screen: media sized from probes, other elements from their `picture.size` with the live override; each layer's `transform` is
    the live `transform` patch over the saved one, so a panel slider moves the box too; elements
    without the `transform` group are left out, so they can't be picked or dragged, and each layer
    lists the transform `fields` its element supports), `commit.ts` (`TRANSFORM_KEYS`; `transformPatch`: only the
    changed, supported fields, or null), `frame.ts`
    (screen → frame coordinates). Placement is `project`'s `clipPlacement`, so the box and the
    picture always agree.
  - `ui/`: `TransformOverlay` (its root takes the pointer: `pointer-events-auto`, since the overlay wrappers ignore it), `SelectionBox`, `box.press.ts` (`pressBox`, `pressHandle`, `pressPicture`), `transform.gesture.ts` (while dragging, the preview
    draws the live value through `PreviewApi.previewTransform` and the box follows through direct
    DOM updates; release commits one `element.setProps` with a `transform` patch of the changed, supported (and `at`, the playhead, so an animated field gets a key there)
    fields, one undo step; nothing when none changed), `layers.hook.ts`. The box shows
    when the selection is one clip or one linked picture + sound (`selectionSubject`). An element
    that `except`s fields: the box hides the corners without `scale`, the side handles without `scaleX` / `scaleY`, the
    crosshair without both `pivotX` and `pivotY`, and the rotate handle without
    `rotation`, and a picture without `x` and `y` is selected by a click but not dragged.
- **Cards** (clips in space): `visibleLayers` gives each its `place` (`spacePlace` of `project`, live values included) and `space`; neither is there on a flat clip or while the preview draws flat. A press picks through `place.toFlat`, so the empty side of a turned picture isn't hit. `SelectionBox` is one layer over the frame for every clip: an SVG polygon through the shown corners (`data-handle="move"`) and handles set at their points, which keep their size; what is behind the viewer is hidden, the whole outline with any of its corners. Scale, stretch and rotate read the pointer on the card's own plane, as the card was at the press; past its horizon the drag waits. The rotate handle sits outside the box and can itself be past it: then the drag holds the middle of the top side (`rotateGrip`). A move follows the pointer with `slideDelta`, and what snaps to the center lines is the pivot, 8 screen px away whatever the depth. A card seen from its edge can't be dragged. The box goes by the place of the transform being drawn, since the pivot moves with it. The crosshair hides on a card that turns or tilts (depth alone keeps it).
- **Keys, paths and motion:** `visibleLayers` reads each clip through `placedClip(state, clip, time, live)` (`project`), so the box sits on the picture the engine draws, on a follower's path and in the middle of an In, Out or Loop too; the live patch goes in as its live values. A layer carries `shift` (`CanvasShift`: what its path and its motion add now, `scale` being a factor), and a gesture takes it off before committing (`unshift`, `logic/commit.ts`), since the clip stores its offset from the path and its place at rest: a move changes `x`/`y` by the drag, a corner multiplies the scale by the same factor (the limits are those of the clip's own scale) and a turn adds the same angle (the center snap, its guides and Shift's steps go by the place and angle at rest), so nothing jumps on release or when the part ends. Moving the pivot keeps the picture at rest in place (`still`, the layer's transform without its motion), so while a part scales or turns the clip the drawn picture shifts a little: it now grows from another point. A clip its motion hides, or whose scale (its own, by keys or by motion) is under `transformConfig.box.leastScale`, has no layer: no box, no hit.
- **Known limits:** while a part turns the picture about its own `origin`, a side handle stretches by the drag but may not stay right under the pointer. While a part with an `origin` plays, the pivot's cross sits on the pivot's point of the picture as drawn, a little off the point (`x`, `y`) that scaling and turning go about.
- **While it plays** (`ui/layers.hook.ts`): nothing renders because a clip moves. `useVisibleLayers` renders when other pictures are shown, on a pause, a seek and an edit. What is drawn on a picture is moved by hand: `useLayerMoves(move)` hands `move` the layers on each tick, and after a render during playback, to write to the DOM (here the box and its cross, `boxPicture`; `mask`'s outlines, `path`'s check marks, `automask`'s view). With a `root`, nothing is written while a drag that started in it runs (`ui/drag.watch.ts`), so what is dragged stays under the pointer. A press during playback brings the list up to date before any handler gets it (`preview`'s `onPressInPlay`), so handlers use the layers they rendered with. What starts without a press (a key) reads them with `useLayerReader()`.
- **Mattes:** `visibleLayers` keeps clips on a matte track (`matteTracks`, `project`) but marks them `matte: true`; a canvas click skips them, while a selected matte clip still gets its box.
- **Keyed rotation:** a new track of `transform.rotation` carries `wrap` (`transformConfig.rotation.fullTurn`, 360), so past ±3600° it goes on by whole turns instead of stopping; a track made before has none and stops there. Known limit: a key added where the value has wrapped takes the wrapped number, so the motion around it turns the other way.
- **Not yet:** fill the frame, crop, a switch on the Composite band, keeping an off-center pivot in place when a composition is resized with `scale` and its aspect changes (`composition/logic/resize.ts`).

| Command                                 | MCP tool                                 |
| --------------------------------------- | ---------------------------------------- |
| `transform.reset`                       | `transform_reset`                        |
| `transform.flip`                        | `transform_flip`                         |
| `element.setProps` with `{ transform }` | `element_set_props` (owned by `element`) |

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Transform module: canvas tools to move, scale, stretch, rotate and pivot clips in the preview.
transform.commands.ts  # transformCommands: Commands of the transform module. Also resetTransform, flipTransform.
transform.composite.group.ts  # How a picture lands on what's under it: a blend mode and an opacity.
transform.config.ts  # The numbers of the canvas gestures and of the transform properties' ranges, and how to find the overlay and its box.
transform.group.ts  # Where a picture sits in the frame, the After Effects way: its pivot sits at `x`, `y` from the frame's center (output px, y down); scale (1 = fitted),…
transform.mcp.ts  # Agents reset and flip pictures with the same commands as the inspector.
transform.menu.ts  # Flip and Reset transform in a clip's menu: for pictures, which are what the transform places.
transform.module.ts  # Placing pictures in the frame: the `transform` shared group (edited with `element.setProps`), `transform.reset` (MCP `transform_reset`) and the canva…
transform.points.ts  # Who takes over a plain drag of a picture on the canvas (a clip on a path).
transform.props.ts  # The declarations of angles and offsets, shared by the groups that place a clip.
transform.ref.ts  # Handle of the transform module: pass it to `require` / `useModule`.
transform.types.ts  # Types: TransformApi, FramePoint, ScreenRect, CanvasShift, VisibleLayer, TakeCanvasOptions, FlipAxis, TransformField, +7.
logic/
  box.ts  # Where the parts of the box around a picture show in the frame, also around a card in space.
  commit.ts  # TRANSFORM_KEYS: Every field of a clip's transform, in the identity's order. Also transformPatch, unshift.
  frame.ts  # screenToFrame: A screen point as a point in the frame, in output pixels. Also toFramePoint.
  gestures.ts  # moveTransform: Moves by a frame-pixel delta; an axis within `snap` px of the frame's center snaps to it. Also clampScale, scaleTransform, rotateTransform, stretchTransform, pivotTransform.
  layers.ts  # Pictures on screen at `time` (media clips and elements that draw themselves), top-most first (the order to hit-test in).
  picking.ts  # Finding the picture under a point of the frame, also of a card that turns, tilts or moves in depth.
  slide.ts  # A drag on the screen as a move of a clip, which may be a card in space.
  source.ts  # The size of a clip's picture before its transform, the clip being as it is at the moment (`animatedClip`), with `live` values over it.
ui/
  FlatNote.tsx  # Says over the frame that a clip in space on screen is shown flat, while a tool has the preview do so.
  SelectionBox.tsx  # The outline of the selected picture (or of anything placed like one), a layer over the whole frame: drag inside to move, a corner to scale, a side to…
  TransformOverlay.tsx  # Canvas tools over the preview frame: click a picture to select its clip, then move, scale, stretch or rotate it, or move its pivot.
  box.press.ts  # pressBox: Hands a press on something drawn over the selected picture's box to the part of the box under the pointer, as if nothing covered it. Also pressHandle, pressPicture.
  box.style.ts  # The box around a picture as CSS, and written straight to the DOM.
  drag.watch.ts  # Watches the drags that start inside `root`: whether one runs (`running`), from the pointer's first move until it is let go or cancelled, or Escape en…
  index.ts  # What this folder exports.
  layers.hook.ts  # useVisibleLayers: Pictures (video and text) on screen at the playhead, top-most first. Also useLayerReader, useLayerMoves.
  take.canvas.hook.ts  # Takes the canvas for a tool while it is `active` and mounted (`TransformApi.takeCanvas`).
  transform.gesture.ts  # Drags a clip's picture on the canvas.
```

<!-- file-tree:end -->
