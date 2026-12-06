/**
 * Workspace module: which project is open and where it lives. The start screen, saving and
 * autosave, opening, renaming and the recent list. The document itself lives in `project`.
 * @module workspace
 */
/** Commands on the project as a whole. */
export {
  listRecent,
  newProject,
  openProject,
  renameProject,
  saveProject,
  saveProjectAs,
  setDescription,
  showStart,
} from "./workspace.commands";
export type {
  LeaveTask,
  RecentProject,
  RelinkKind,
  RelinkRowsProps,
  SaveStatus,
  StartScreenItem,
  StartView,
  WorkspaceApi,
  WorkspaceSession,
} from "./workspace.types";

/**
 * `relinkKinds`: kinds of file kept by path that the relink dialog lists (media is the
 * workspace's own). `startScreenItems`: controls in the start screen's header, before Close.
 */
export { relinkKinds, startScreenItems } from "./workspace.points";

/** One missing file in the relink dialog (name, Locate…), for a `RelinkKind`'s rows. */
export { RelinkRow } from "./ui";

/** `path`, ending in an extension (the project's by default), for a path a save dialog gave. */
export { withExtension } from "./logic/names";

/** Module definition, loaded by the app shell. */
export { workspaceModule } from "./workspace.module";
/** Handle for `require(workspaceRef)` / `useModule(workspaceRef)`. */
export { workspaceRef } from "./workspace.ref";
