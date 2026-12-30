# solid

Flat colours and gradients. A solid sits in the media library like a file, with its own smart bin, and dragging one onto a timeline makes a clip of five seconds.

- **Tier:** feature
- **Requires:** `project`, `element`, `media`, `transform`
- **Contributes:** `elements` (`solid`), `libraryKinds` (`solid`: smart bin "Solid colors", `SolidTile`, `SolidButton`)
- **Points it owns:** —
- **API:** none
- **Files:**
  - `solid.element.ts`: the element: a `fill` (a `#rrggbb` color or a gradient, one value that can be keyed), a size, and the transform and composite groups. Its size defaults to the format, and `clip.props` keeps only what differs, so a clip that stores no size follows its composition (`picture.followsFrame`). The row's reset goes back to that. Sizes can't be keyed.
  - `solid.commands.ts`: the commands below. Library solids live in the document (`ProjectState.solids`), each with a `fill`.
  - `solid.config.ts`: `solidConfig`, the limits of a name and a side, the first fills, the dialog's swatches.
  - `ui/`: `SolidTile`, `SolidButton`, `SolidDialog`, `useSolidEntries`.
- **Invariants:** a clip holds its own copy of the colour, so changing or removing a library solid never touches clips. A library solid with no size matches the frame; a size is both sides or neither. The same dialog creates and edits; a tile edits on a double click or from its right-click menu.
- **Left out on purpose:** blend modes canvas 2D can't do (Subtract, Linear Burn, Vivid Light: they need their own GPU pipeline), gradients on text outlines, boxes and shadows or on stickers.

| Command        | MCP tool       | Notes                                                                                           |
| -------------- | -------------- | ----------------------------------------------------------------------------------------------- |
| `solid.create` | `solid_create` | In `binId` or Master. No size matches the frame. `media.no_bin`, `solid.invalid_size`           |
| `solid.update` | `solid_update` | `binId: null` is Master; a null size matches the frame. `solid.not_found`, `solid.invalid_size` |
| `solid.remove` | `solid_remove` | Clips keep their colour. `solid.not_found`                                                      |

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # What this folder exports.
solid.commands.ts  # createSolid: Adds a solid color to the library. Also updateSolid, removeSolid, solidCommands.
solid.config.ts  # The numbers and colors the solid module works with.
solid.element.ts  # A flat colour or gradient on the timeline.
solid.mcp.ts  # Agents manage library solids with the same commands as the user.
solid.module.ts  # Solid colors: the element, library items with their own smart bin, and the dialog.
solid.ref.ts  # Handle of the solid module: pass it to `require` / `useModule`.
solid.types.ts  # Types: SolidApi.
ui/
  SolidButton.tsx  # Opens the dialog that adds a solid color to the library.
  SolidDialog.tsx  # Name, fill and size of a new solid, or of `solid`.
  SolidTile.tsx  # A solid in the library.
  index.ts  # What this folder exports.
```

<!-- file-tree:end -->
