# space

Clips as cards in 3D: the inspector's **3D** section turns a picture (Turn), tilts it (Tilt) and moves
it farther or closer (Depth). The values can be keyed like any other.

- **Tier:** feature
- **Requires:** `project`, `element`, `transform`
- **Contributes:** shared group `space` (`sharedGroups`), supported by media, text, sticker, solid and
  composition clips, on video tracks
- **API:** none
- **Files:** the group stores `clip.space`, removed while all three are 0. Where a turned card lands is
  `spacePlace` of `project`. Split and Freeze frame carry it through `sharedValues`; a composition
  resize with `scale` scales Depth by the height's ratio.
- **Points it owns:** none
- **Not yet:** a turn handle on the canvas, a camera

Turn above 0 brings the right edge closer, Tilt above 0 takes the top edge away, Depth above 0 is
farther. Turn and Tilt are stored in (−180, 180]; keys may go on by whole turns.

There are no commands or tools of its own: agents use `element_set_props`
(`{ "space": { "turn": 30 } }`), `element_reset_props` and the keyframe tools (`space.turn`,
`space.tilt`, `space.depth`).

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Space module: clips that turn, tilt and move in depth.
space.config.ts  # The numbers of the space module.
space.group.ts  # A card in 3D: Turn (positive brings the right edge closer) and Tilt (positive takes the top edge away) in degrees, and Depth (positive is farther) in…
space.module.ts  # Clips as cards in 3D: the `space` shared group (Turn, Tilt, Depth), edited with `element.setProps` and keyed like any other field.
space.ref.ts  # Handle of the space module: pass it to `require` / `useModule`.
space.types.ts  # Types of the space module.
```

<!-- file-tree:end -->
