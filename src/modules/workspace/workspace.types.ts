import type { ComponentType } from "react";
import type { StoreApi } from "zustand/vanilla";
import type { ActorId, Micros, PatchableStore } from "@/core";
import type { MediaApi } from "@/modules/media";
import type { MediaAsset, ProjectApi, ProjectState } from "@/modules/project";
import type { PreviewApi } from "@/modules/preview";

/** Where the open project stands. `blank`: nothing on disk yet, and nothing worth writing. */
export type SaveStatus = "blank" | "saved" | "saving" | "failed";

/** The open project. View state: never in the document, never undoable. */
export interface WorkspaceSession {
  /** Its file; null until the first write. */
  path: string | null;
  /** The file's name without the extension. */
  name: string;
  status: SaveStatus;
}

/** What the start screen shows. */
export type StartView = "hidden" | "home" | "all";

/** The workspace's dialogs. */
export interface WorkspaceUi {
  start: StartView;
  /** Whether the list of missing files is open. */
  relink: boolean;
}

/** What a relink kind's rows are given. */
export interface RelinkRowsProps {
  /** Reports how many of its files are missing now (0 when none); called whenever that changes. */
  onCount(count: number): void;
}

/**
 * A kind of file a project keeps by path (media, LUTs), contributed to `relinkKinds`. Its
 * `component` draws a row with a Locate button for each of its missing files, and reports their
 * count, so the dialog closes once every kind has none.
 */
export interface RelinkKind {
  id: string;
  /** Lower comes first. */
  order: number;
  /** Said under the dialog's text while this kind has missing files (how its Locate works). */
  note?: string;
  component: ComponentType<RelinkRowsProps>;
}

/** A control on the start screen's header, contributed to `startScreenItems` (Settings' gear). */
export interface StartScreenItem {
  id: string;
  /** Lower comes first. */
  order?: number;
  component: ComponentType;
}

/** A project in the recent list, with what its row shows. */
export interface RecentProject {
  path: string;
  name: string;
  /** When it was last opened or saved, in ms since the epoch. */
  lastUsed: number;
  width: number;
  height: number;
  /** Length of Main. */
  duration: Micros;
  /** What the project is about. */
  description?: string | undefined;
  /** A small picture as a data URL. */
  thumbnail?: string;
}

/** The recent list and which of its files are gone. */
export interface RecentsState {
  items: RecentProject[];
  /** Paths of listed projects whose file is gone. */
  gone: string[];
}

/** The recent list, kept in the app data folder. */
export interface Recents {
  store: StoreApi<RecentsState>;
  load(): Promise<void>;
  /** Adds a project or updates its row, keeping its thumbnail, and moves it to the top. */
  touch(project: Omit<RecentProject, "thumbnail">): void;
  setThumbnail(path: string, thumbnail: string): void;
  rename(from: string, to: string, name: string): void;
  remove(path: string): void;
  /** Looks again at which listed files exist. */
  refresh(): Promise<void>;
}

/**
 * Work another module finishes before the project is left (a recording stopped and placed). It
 * runs outside any command, so it runs its own through the bus.
 */
export interface LeaveTask {
  /** Finishes the work, telling the user itself when it can't. */
  finish(): Promise<void>;
  /**
   * Why the project can't be left right now, or null. Checked by `workspace.new` and
   * `workspace.open`, which then refuse with this `code`, so an agent can't strand the work.
   */
  blocking(): { code: string; message: string } | null;
}

/** Where a file keeps a fill, now and up to version 8. */
export interface FillPlace {
  /** The group of values it is in; missing when it sits among the clip's own. */
  group?: string;
  /** Up to version 8, the name of its type: "color" or "gradient". */
  type: string;
  /** The name of the one value it is now. */
  into: string;
}

/** The project file, as written. */
export interface ProjectEnvelope {
  format: string;
  version: number;
  appVersion: string;
  savedAt: string;
  document: ProjectState;
}

/** A saved file, ready to become the document. */
export interface PreparedProject {
  document: ProjectState;
  /** Media still not found. Already marked `missing`. */
  missing: MediaAsset[];
}

/** Writes the document in the background. */
export interface Autosave {
  /** Writes pending changes now. False when the write failed. */
  flush(): Promise<boolean>;
  /** Writes now, even with no changes, even a blank project. False when the write failed. */
  save(): Promise<boolean>;
  /** The document is now this one, and it's on disk (or blank). */
  adopt(state: ProjectState): void;
  dispose(): void;
}

/** What autosave needs. */
export interface AutosaveDeps {
  store: PatchableStore<ProjectState>;
  /** Whether this state is worth a file without being asked. */
  worthWriting(state: ProjectState): boolean;
  write(state: ProjectState): Promise<void>;
  /** `asked`: the failed write was a `flush` or a `save`, whose caller is told, not one of its own. */
  onStatus(status: "saving" | "saved" | "failed", error?: unknown, asked?: boolean): void;
}

/** What the workspace needs from the rest of the app. */
export interface WorkspaceDeps {
  project: ProjectApi;
  media: MediaApi;
  preview: PreviewApi;
  /** How toasts name an actor. */
  nameOf(actor: ActorId): string;
}

/** The open project and everything done to it. */
export interface WorkspaceCore {
  /** The open project. Read with `useStore(api.session, selector)`. */
  readonly session: StoreApi<WorkspaceSession>;
  readonly ui: StoreApi<WorkspaceUi>;
  readonly recents: Recents;
  /**
   * Writes everything and refreshes the thumbnail. Refuses with a task's `blocking()` failure
   * while one holds the project, or throws `workspace.save_failed`. Called inside `workspace.new`
   * and `workspace.open`.
   */
  leave(): Promise<void>;
  /**
   * Finishes every `beforeLeave` task, in the order added, outside the bus: call it, and await
   * it, before running `workspace.new` or `workspace.open` (the start screen, the pickers, the
   * recent list, window close do). A task that throws is logged and the rest go on.
   */
  prepareLeave(): Promise<void>;
  /** Adds work finished before the project is left. Returns what removes it. */
  beforeLeave(task: LeaveTask): () => void;
  /** Writes now, even a blank project. Throws `workspace.save_failed`. */
  save(): Promise<WorkspaceSession>;
  /** Writes to `path`, and autosave follows it. Throws `workspace.save_failed`. */
  saveAs(path: string): Promise<WorkspaceSession>;
  /** Renames the project and its file. Throws `workspace.bad_name`, `workspace.name_taken`. */
  rename(name: string): Promise<WorkspaceSession>;
  /** Reads a file and finds its media, without changing the open project. */
  prepare(path: string): Promise<PreparedProject>;
  /** Call after replacing the document: a project from `path`, or a new one with `null`. */
  opened(
    path: string | null,
    document: ProjectState,
    missing: readonly MediaAsset[],
    name?: string,
  ): void;
  /** Shows the actor's act to the user when an agent did it. */
  announce(actor: ActorId, did: string): void;
  /** The folder new projects go to. */
  folder(): Promise<string>;
  dispose(): void;
}

/** The workspace module's API for one kernel, with the questions only a person can answer. */
export interface WorkspaceApi extends WorkspaceCore {
  /** Asks the user which file to open, then opens it. Doesn't wait for the answer. */
  askOpen(): void;
  /** Asks the user where to save, then saves. Doesn't wait for the answer. */
  askSaveAs(): void;
}
