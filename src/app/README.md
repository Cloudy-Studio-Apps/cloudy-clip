# app

The shell: it starts the kernel, loads the modules and lays out what they contribute. It reads points
only (`layoutPanels`, `appPages`, `topBarItems`, `appMenuItems`, `keybindings`, `appOverlays`) and
imports no module's UI. `bootstrap.ts` is the one file that lists modules: a new one is added there.

Shortcuts run in `app.keybindings.ts`. Space is a focused button's (`button` or `role="button"`, which has
to take it), not playback's, when Tab was used since the last press. A button that was only clicked, or got
the focus in a popover opened with the mouse, leaves Space to playback.

The timeline's region is 300 px high until its edge is dragged. What sits in it can ask for more with `core`'s
`useRegionHeight(px)` (`layout/asked.height.hook.ts`): the tallest ask counts, for as long as its component is
mounted and no page covers the editor. The preview keeps its least, and a height the user dragged always wins.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
App.tsx  # The editor: panels and keybindings come from what modules contribute to the shell points.
Notifications.tsx  # Transient toasts in the bottom-right corner.
StartupSplash.tsx  # What shows while modules load: the logo, with the seal bobbing as it waits.
app.keybindings.ts  # Runs the `keybindings` point on `window`.
bootstrap.ts  # Starts the editor: creates the kernel, loads modules, surfaces command results to the user, and connects the MCP bridge so agents can drive the edito…
layout/
  LayoutHost.tsx  # The editor layout: top bar; side panels (as rail tabs), the preview and the inspector; the timeline below.
  LayoutRegion.tsx  # One area of the layout grid.
  PanelSlot.tsx  # Renders panels one after another, each behind its own error boundary.
  ResizeHandle.tsx  # A wide invisible hit area on a panel edge, with a thin line that lights up on hover and drag.
  SidePanels.tsx  # The side slot: a rail with one tab per panel, and the open panel next to it.
  SideRail.tsx  # The tool rail: one tab per side panel (Media, and later Audio, Text, …).
  asked.height.hook.ts  # What the timeline's region gives to `RegionHeight`: writes the tallest height asked for on the grid, under the one the user dragged, and takes it awa…
  layout.sizes.ts  # TOP_BAR_HEIGHT: Height of the top bar, in px. Also ASKED_HEIGHT_VAR, askedHeight, RESIZE_RULES, clampSize, readPanelSizes, savePanelSizes.
  layout.types.ts  # Types: ResizableArea, ResizeRule, PanelSizes.
top-bar/
  Brand.tsx  # The foca watona and the app's wordmark.
  HistoryControls.tsx  # Undo and redo over the shared history, so an agent's edit can be undone like any other.
  PageTabs.tsx  # A tab for every page modules contribute, in order, with a divider between groups.
  TopBar.tsx  # The bar across the top: the brand on the left, the page tabs in the middle, undo/redo and modules' items on the right.
  app.menu.ts  # The logo's menu: what modules contribute by submenu, a way to each page, then entries of its own.
```

<!-- file-tree:end -->
