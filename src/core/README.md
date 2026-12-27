# core

The kernel. Modules and (later) plugins import it only through `@/core`.

| Piece                    | Where                             | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------ | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Command bus              | `command/`                        | Validates (Zod), serializes, runs, rolls back on throw, times out at 30 s, never throws. `CommandInputs` maps ids to inputs (modules extend it), `PanelCommandId` = ids taking `clipIds`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| History                  | `history/`                        | One undo/redo log of Immer patches, tagged with origin and actor. Each actor undoes their own steps once `scopeUndo` is on. A step is reverted past others' newer steps by writing field values (`StorePolicy` on the store), refused with `history.conflict` when someone touched the same field or the document would be invalid. A policy's optional `settle` runs inside every change, so derived values are written in the same step.                                                                                                                                                                                                                                                                                          |
| Patchable stores         | `store/`                          | Zustand stores whose changes are recorded as patches. Changed only via `ctx.mutate`, or replaced whole via `ctx.replace` (only in a non-undoable command: it validates with the store's policy, refuses with `store.invalid`, and clears history).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Saved stores             | `store/store.saved.ts`            | `createSavedStore(key, schema, defaults)`: a plain Zustand store of the user's own choices (the theme, sound presets), read from `localStorage` under `key` (the defaults when missing or not matching `schema`) and saved there on each change. Outside the project and history; when storage is blocked the value lasts for the session.                                                                                                                                                                                                                                                                                                                                                                                          |
| Module host              | `module/`                         | `defineModule`/`defineModuleRef`; orders by `requires`/`after`, runs `setup` per kernel, `require(ref)`, `onDispose`; failures isolated (cleanups run), dependents skipped.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Points                   | `module/points.ts`                | `definePoint`; per-kernel registry of contributions (keyed points reject duplicates).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Shell points             | `shell/`                          | `layoutPanels`, `keybindings`, `topBarItems`, `appOverlays`, `matchKeybinding` (a `Keybinding` has `key`, `mod?`, `shift?`, `alt?`): what the app shell renders and runs. Side panels show as rail tabs (`title`, `icon`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| MCP                      | `mcp/`                            | Tool registry, `commandTool`, `textResult` (compact JSON), `errorResult` and `toInputJsonSchema` helpers, bridge to the native server. Each call carries its `McpCaller`; the bridge gives tools a bus that runs as that caller, and an `McpObserver` (`ctx.mcp.observe`) can refuse calls, name their undo steps and add notes to the reply. A tool's optional `label` (`commandTool` sets it to the command's label) names the undo step an agent's call makes (a command's own `labelFor(input)`, when it has one, wins over it and over the command's `label`); without one the step is named from the tool name. `history_list` reports `canUndo`, `canRedo`, `undoLabel` and `redoLabel` for the caller, `past` for everyone. |
| Errors                   | `errors/`                         | `Result`, `CommandFailure`, `toAppError` (any thrown value as `{ code, message }`, the native side's plain `{ code, message }` rejections included), scoped logger, panel `ErrorBoundary`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| React                    | `react/`                          | `KernelProvider`, `useKernel`, `useModule(ref)`, `usePoint(point)`, `useHistory`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Numbers, objects, typing | `math/`, `objects/`, `shell/`     | `clamp`, `clamp01`, `lerp`, `roundTo`; `isPlainObject`, `deepEqual`; `isTyping` (a key event from a field being typed in).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Time, ids, notifications | `time/`, `ids/`, `notifications/` | `Micros` helpers, readable ids, toasts; `report(result)` toasts a failed command and returns its value.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Built-in `history` module (`historyRef`, core): commands `history.undo`, `history.redo` (act for the caller), `history.undoFor` (the user reverts a collaborator's step); MCP tools `history_undo`, `history_redo`, `history_list`; keybindings Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y.

**Pages.** `appPages` (`{ id, label, icon, group?, order?, component?, keepsPlayback?, timelineScope? }`) are the pages of the app, each with a tab in the top bar: Media, Edit, Sound | Export. A module or plugin adds one with `contribute(appPages, …)`. `group` names an `appPageGroups` entry (`{ id, order? }`), and a divider separates groups: `PAGE_GROUP_CREATE` is the default and `PAGE_GROUP_DELIVER` holds Export. A page may contribute its own group; one nobody declared comes last. `groupPages` puts them in tab order. Orders leave gaps (10, 20, 30), so a page can go between two others. The built-in `pages` module holds which one shows (`pagesRef`, `store`), contributes the two groups and the Edit tab (`EDITOR_PAGE`, the one page with no `component`), and the `pages.show` command changes it. `followPageLeave(pages, pageId, onLeave)` calls `onLeave` each time that page stops being the active one (Sound and Tint use it to drop state that shows only there). The editor stays mounted under a page. Playback pauses when you leave the editor, and plain keys (Space, S, Delete) only work on the editor, unless the page sets `keepsPlayback`: then playback goes on and the keys work there. `timelineScope` (`TimelineScopeName`, `"all"`, `"sound"` or `"subtitle"`, default `"all"`) tells the timeline what a page's edits may reach: on `"sound"` they leave pictures alone. `timeline` reads it; core only carries it.

`appMenuItems` holds the entries of the app's menu, behind the logo. An entry names its submenu (`menu`); one without sits in the menu itself, after the submenus and Go to, under a rule. A `keybinding` gives an entry its shortcut and, without `run`, what it does, so a menu entry and its key can't drift apart. The shell adds a Go to submenu from `appPages`.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # Public API of the kernel.
kernel.ts  # Creates a kernel and loads the built-in modules: `history` (undo/redo commands and tools) and `pages` (which page shows).
kernel.types.ts  # Types: Kernel.
command/
  command.actor.ts  # The person at this app.
  command.bus.ts  # Creates the command bus.
  command.define.ts  # Declares a command.
  command.types.ts  # Types: CommandOrigin, ActorId, CommandContext, CommandDefinition, ExecuteOptions, CommandExecutedEvent, CommandInputs, PanelCommandId, +3.
errors/
  ErrorBoundary.tsx  # Isolates a panel: if anything inside it throws while rendering, only that panel shows a fallback and the rest of the editor keeps working.
  logger.ts  # Creates a scoped logger.
  logger.types.ts  # Types: Logger.
  result.ts  # ok: Builds a successful Result. Also err, CommandFailure, toAppError.
  result.types.ts  # Types: AppError, Result.
history/
  history.commands.ts  # Built-in undo/redo commands, so agents and plugins can undo through the bus too.
  history.module.ts  # createHistoryModule: The built-in `history` module: undo/redo commands and tools over the kernel's shared history. Also historyRef.
  history.ts  # Creates the patch-based undo/redo log.
  history.types.ts  # Types: HistoryEntry, LogEntry, UndoneEntry, HistorySnapshot, History.
ids/
  ids.ts  # Creates a short random id with a readable prefix, e.g.
math/
  math.ts  # roundTo: Rounded to `decimals` places. Also clamp, clamp01, lerp.
mcp/
  mcp.bridge.ts  # Creates the bridge between the webview tool registry and the native MCP server.
  mcp.registry.ts  # Creates the registry of MCP tools.
  mcp.tool.ts  # defineMcpTool: Declares an MCP tool. Also textResult, errorResult, commandTool, toInputJsonSchema.
  mcp.transport.tauri.ts  # McpTransport over Tauri commands and events (see `src-tauri/src/mcp`).
  mcp.types.ts  # Types: McpContent, McpToolResult, McpCaller, McpToolContext, McpToolDefinition, McpToolManifest, McpCall, McpCallVerdict, +5.
module/
  module.define.ts  # defineModuleRef: Creates the typed handle of a module. Also defineModule.
  module.order.ts  # Orders modules so every module comes after its `requires` and `after` (Kahn's algorithm, keeping input order among ready modules).
  module.registry.ts  # Creates the module registry of one kernel.
  module.types.ts  # Types: Disposer, ModuleTier, ModuleStatus, ModuleRef, ModuleSetup, ModuleContext, ModuleDefinition, AnyModuleDefinition, +2.
  points.ts  # definePoint: Defines an extension point. Also createPointRegistry.
  points.types.ts  # Types: PointOptions, Point, PointReader, PointRegistry, PointEntry.
notifications/
  notifications.report.ts  # Tells the user when a command failed, as a toast (rule 32): `bus.run(...).then(report)`.
  notifications.ts  # notificationsStore: Ephemeral store of on-screen notifications (toasts). Also dismiss, notify.
  notifications.types.ts  # Types: NotificationLevel, Notification, NotificationsState.
objects/
  objects.ts  # isPlainObject: Whether a value is a plain object (a group of values), not an array or null. Also deepEqual.
react/
  react.context.tsx  # KernelProvider: Makes the kernel available to React components. Also useKernel, useHistory, useModule, usePoint.
shell/
  shell.pages.ts  # EDITOR_PAGE: The editor's page. Also pagesRef, showPage, followPageLeave, pagesModule.
  shell.points.ts  # layoutPanels: Panels of the editor layout. Also topBarItems, appOverlays, PAGE_GROUP_CREATE, PAGE_GROUP_DELIVER, appPages, appPageGroups, groupPages, appMenuItems, +2.
  shell.types.ts  # Types: LayoutSlot, PanelIcon, LayoutPanel, TopBarItem, TimelineScopeName, AppPage, AppPageGroup, PagesState, +6.
  shell.typing.ts  # Whether a key event comes from a field the user is typing in.
store/
  store.patchable.ts  # createPatchableStore: Creates a PatchableStore with the given initial state. Also asInternal.
  store.saved.ts  # A store of the user's own choices, kept outside the project: read from `localStorage` under `key` (the defaults when it's missing or doesn't match `s…
  store.types.ts  # Types: PatchableStore, FieldChange, FieldWrite, StorePolicy, StoreChange, PatchableStoreInternal.
time/
  time.ts  # formatTimecode: Formats a time as `HH:MM:SS.cc` (hours omitted when zero). Also MICROS_PER_SECOND, secondsToMicros, microsToSeconds.
  time.types.ts  # Types: Micros.
```

<!-- file-tree:end -->
