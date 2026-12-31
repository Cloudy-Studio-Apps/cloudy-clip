/**
 * Public API of the kernel. Modules (and, later, plugins) import from `@/core` only.
 * @module core
 */

// Kernel
export { createKernel } from "./kernel";
export type { Kernel } from "./kernel.types";

// Commands
export { LOCAL_ACTOR } from "./command/command.actor";
export { defineCommand } from "./command/command.define";
export type {
  ActorId,
  CommandBus,
  CommandInputs,
  PanelCommandId,
  CommandContext,
  CommandDefinition,
  CommandExecutedEvent,
  CommandOrigin,
  ExecuteOptions,
} from "./command/command.types";

// History
export { historyRef, undoShortcut } from "./history/history.module";
export type { History, HistoryEntry, HistorySnapshot } from "./history/history.types";

// Document stores
export { createPatchableStore } from "./store/store.patchable";
/** A store of the user's own choices, kept in `localStorage` (outside the project and history). */
export { createSavedStore } from "./store/store.saved";
/** Who asks for the same thing at once: it holds while anyone does. */
export { createOwners } from "./store/store.owners";
export type {
  FieldChange,
  Owners,
  PatchableStore,
  StoreChange,
  StorePolicy,
} from "./store/store.types";

// Modules
export { defineModule, defineModuleRef } from "./module/module.define";
export type {
  AnyModuleDefinition,
  Disposer,
  ModuleContext,
  ModuleDefinition,
  ModuleRef,
  ModuleRegistry,
  ModuleSetup,
  ModuleStatus,
  ModuleTier,
} from "./module/module.types";
export { createPointRegistry, definePoint } from "./module/points";
export type { Point, PointOptions, PointReader, PointRegistry } from "./module/points.types";

// Shell points (panels, keybindings)
export { EDITOR_PAGE, followPageLeave, pagesRef, showPage } from "./shell/shell.pages";
export {
  appOverlays,
  appPageGroups,
  appPages,
  groupPages,
  PAGE_GROUP_CREATE,
  PAGE_GROUP_DELIVER,
  keybindings,
  layoutPanels,
  matchKeybinding,
  shortcutOf,
  appMenuItems,
  topBarItems,
} from "./shell/shell.points";
export type {
  AppOverlay,
  AppPage,
  AppPageGroup,
  AskHeight,
  AppMenuItem,
  TimelineScopeName,
  Keybinding,
  KeybindingAction,
  KeyPress,
  KeyShortcut,
  LayoutPanel,
  LayoutSlot,
  PagesApi,
  PagesState,
  PanelIcon,
  TopBarItem,
} from "./shell/shell.types";

/** Whether a key event comes from a field the user is typing in. */
export { isTyping } from "./shell/shell.typing";
/** Whether a key press may run a shortcut: a fresh one, not while typing nor with a dialog open. */
export { isShortcut } from "./shell/shell.typing";

// MCP
export {
  commandTool,
  defineMcpTool,
  errorResult,
  textResult,
  toInputJsonSchema,
} from "./mcp/mcp.tool";
export { createMcpBridge } from "./mcp/mcp.bridge";
export { createTauriMcpTransport } from "./mcp/mcp.transport.tauri";
export type {
  McpBridge,
  McpCall,
  McpCallVerdict,
  McpCaller,
  McpContent,
  McpObserver,
  McpRegistry,
  McpToolContext,
  McpToolDefinition,
  McpToolManifest,
  McpToolResult,
  McpTransport,
} from "./mcp/mcp.types";

// Errors
export { CommandFailure, err, ok, toAppError } from "./errors/result";
export type { AppError, Result } from "./errors/result.types";
export { createLogger } from "./errors/logger";
export type { Logger } from "./errors/logger.types";
export { ErrorBoundary } from "./errors/ErrorBoundary";

// Numbers and objects
/** `value` kept between `min` and `max`. */
export { clamp } from "./math/math";
/** `value` kept between 0 and 1. */
export { clamp01 } from "./math/math";
/** The value `p` of the way from `a` to `b`. */
export { lerp } from "./math/math";
/** `value` rounded to `decimals` places. */
export { roundTo } from "./math/math";
/** An angle in degrees as radians. */
export { radians } from "./math/math";
/** How light a color looks, in the range its channels have, and what each channel counts for in it. */
export { LUMA, luma } from "./math/color";
/** The place of each thing in an order things start in. */
export { PLACES } from "./math/places";
export type { PlaceOrder } from "./math/math.types";
/** A repeatable random generator of a string, and the number it starts from. */
export { hashSeed, seededRandom } from "./math/random";
/** `values` without the undefined ones, and `base` with changes made. */
export { definedOnly, patched } from "./objects/objects";
export type { Changes } from "./objects/objects.types";
/** Whether a value is a plain object (a group of values), not an array or null. */
export { isPlainObject } from "./objects/objects";
/** Whether two plain values hold the same, member by member, whatever the order of the members. */
export { deepEqual } from "./objects/objects";

// Ids
export { createId } from "./ids/ids";

// Time
export {
  MICROS_PER_SECOND,
  formatTimecode,
  microsToSeconds,
  parseTimecode,
  secondsToMicros,
} from "./time/time";
export type { Micros } from "./time/time.types";

// Notifications
export { dismiss, hold, notificationsStore, notify, release } from "./notifications/notifications";
export type {
  Notification,
  NotificationAction,
  NotificationLevel,
} from "./notifications/notifications.types";

// React
export { KernelProvider, useHistory, useKernel, useModule, usePoint } from "./react/react.context";
/** Asking the shell for a taller region of the layout: the hook for what sits in it, and the context the shell gives it. */
export { RegionHeight, useRegionHeight } from "./react/react.region";
