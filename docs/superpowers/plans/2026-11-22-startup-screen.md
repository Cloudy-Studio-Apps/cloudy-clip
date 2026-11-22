# Startup Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Launch shows one calm sequence (the background, then the seal while modules load, then a full-window start screen), and the editor only appears once a project is chosen or the start screen is closed.

**Architecture:** `main.tsx` renders a splash before it awaits `bootstrap()`, and React replaces the splash with `<App>`. The workspace's start dialog becomes a full-window, opaque start screen in the same `appOverlays` slot. The editor stays mounted underneath it, so it is ready when the start screen closes. The recent list (and which files are gone) is read during workspace `setup`, so it is complete on the first paint.

**Tech Stack:** React 19, Tailwind v4 tokens, Zustand (the workspace `ui` store), Tauri 2.

**Spec:** this plan's Design section, agreed in conversation on 2026-11-22 (Resolve/CapCut model over the After Effects one).

## Design

- **Today's launch:** a blank background while `bootstrap()` runs; then the editor with an empty project; then the start dialog over it; then the recent rows and their "File not found" state arrive late. That is three layout changes, which reads as a glitch.
- **New launch:**
  1. The background (already painted by `index.html`).
  2. After 250 ms, if modules are still loading, the bobbing seal and wordmark fade in. A fast start never shows them.
  3. The start screen, full window and opaque. It shows the new project column, the recent column (or All projects), Open file…, and a close button. Esc and close both lead to the empty editor, which keeps the After Effects path open.
  4. Choosing a project hides the start screen, as today (`opened()` sets `start: "hidden"`).
- **Unchanged:**
  - Ctrl/Cmd+N (`workspace.showStart`) opens the same start screen mid-session.
  - An agent's content in an empty project still hides it (`workspace.session.ts`, the `stopWatching` subscription).
  - `WorkspaceUi.start` keeps its values `hidden | home | all`.
- **Out of scope:**
  - An "open the last project on launch" setting.
  - Blocking editor keybindings behind the start screen (the dialog didn't either).
  - Timing or speeding up `bootstrap()` itself.

## File tree

```
src/
  main.tsx                                   edit: render StartupSplash before awaiting bootstrap()
  app/
    StartupSplash.tsx                        add: seal + wordmark, delayed fade-in
    top-bar/Brand.tsx                        edit: use Wordmark
  ui/
    brand/Wordmark.tsx                       add: SealMark + "cloudy clip" text
    index.ts                                 edit: export Wordmark
    README.md                                edit: Wordmark row
  modules/workspace/
    workspace.module.ts                      edit: await recents load + refresh; StartScreen in appOverlays
    workspace.commands.ts                    edit: showStart wording ("start screen")
    ui/StartDialogHost.tsx                   remove (replaced by StartScreen.tsx)
    ui/StartScreen.tsx                       add: full-window start screen
    ui/index.ts                              edit: export StartScreen instead of StartDialogHost
    ui/AllProjects.tsx                       edit: fill its column instead of a fixed h-[400px]
    README.md                                edit: start screen, launch order
CLAUDE.md                                    edit: rule 33 kit list gains Wordmark
CHANGELOG.md, CHANGELOG.es.md                edit: Unreleased → Changed entry
```

## Global Constraints

- Semantic tokens only (`bg-background`, `text-muted-foreground`, …); no palette colors in chrome. Radius `rounded-xs`…`rounded-lg`; type `text-2xs`…`text-md`, plus `text-display` for the wordmark.
- The seal appears only on the splash and in the start screen's wordmark (a light touch).
- Layering: `src/app` and `src/main.tsx` import `@/ui` and `@/core` only. The workspace module imports `@/ui` and `@/core` only, never `@/app`.
- One component per file, dotted file names, a TSDoc comment on every export.
- No new tests (CLAUDE.md rule 3): this is UI and wiring only. Each task ends with `pnpm typecheck && pnpm lint && pnpm test` green.
- Commits stage only their own files. No `Co-Authored-By` lines and no Claude attribution.

## Review Focus

Vitest has no DOM, so a reviewer and the live check cover these:

1. **A recent-list read or `existing()` that fails at launch:** the workspace module must still load. `refresh()` failing is logged, never thrown out of `setup` (Task 2).
2. **A fast start (under 250 ms):** no splash flash. Only the background shows before the start screen (Task 1).
3. **An agent creating content while the start screen is up:** it closes, and the user sees the editor (existing subscription; check it still works with the new component) (Task 2).
4. **Ctrl/Cmd+N mid-session, then Esc:** returns to the project as it was, with nothing reloaded (Task 2).
5. **A window 360 px wide (Android later):** the columns stack, nothing scrolls sideways, and the close button stays reachable (Task 2).

## Models

| Task                    | Implementer | Reviewer | Why                                      |
| ----------------------- | ----------- | -------- | ---------------------------------------- |
| 1 Splash and wordmark   | haiku       | sonnet   | mechanical: one extraction, one component |
| 2 Full-window start     | sonnet      | sonnet   | clear UI build plus one async setup edge |

---

### Task 1: Splash and wordmark

**Files:**
- Create: `src/ui/brand/Wordmark.tsx`, `src/app/StartupSplash.tsx`
- Modify: `src/ui/index.ts`, `src/ui/README.md`, `src/app/top-bar/Brand.tsx:50-53`, `src/main.tsx`, `CLAUDE.md` (rule 33)

**Interfaces:**
- Produces: `Wordmark({ className?: string, seal?: string })` from `@/ui`. `seal` is the SealMark's size classes, default `"h-[30px] w-9"`. It renders `<SealMark className={seal}/>` followed by the `<span className="font-hand text-display font-extrabold leading-none tracking-[-0.01em]">cloudy clip</span>` now in `Brand.tsx`, inside `<span className={cn("flex items-center gap-2", className)}>`.
- Produces: `StartupSplash()` (no props), in `src/app/StartupSplash.tsx`.

- [ ] **Step 1: Add `Wordmark`, export it from `src/ui/index.ts`, and use it in `Brand.tsx`** in place of the SealMark and span (the button keeps its own classes). Add a `Wordmark` row to the table in `src/ui/README.md`, and add `Wordmark` to the kit list in CLAUDE.md rule 33.
- [ ] **Step 2: Add `StartupSplash`:** `<div className="grid h-screen place-items-center bg-background text-foreground">` around `<Wordmark seal="h-[30px] w-9 animate-bob" className="opacity-0 animate-[appear_0.3s_0.25s_forwards]"/>`. It reuses the existing `appear` keyframe in `src/index.css`. A one-line comment says why: the delay keeps a fast start from flashing.
- [ ] **Step 3: In `src/main.tsx`, call `root.render(<StartupSplash />)` right after `createRoot` and before `bootstrap()`.** The existing `.then` render replaces it, and the error fallback stays as it is.
- [ ] **Step 4: Verify.** Run `pnpm typecheck && pnpm lint && pnpm test`; expected: all pass. The top bar must look the same as before (same classes).
- [ ] **Step 5: Commit**

```bash
git add src/ui/brand/Wordmark.tsx src/ui/index.ts src/ui/README.md src/app/StartupSplash.tsx src/app/top-bar/Brand.tsx src/main.tsx CLAUDE.md
git commit -m "feat(app): a quiet splash while modules load"
```

### Task 2: Full-window start screen

**Files:**
- Create: `src/modules/workspace/ui/StartScreen.tsx`
- Remove: `src/modules/workspace/ui/StartDialogHost.tsx`
- Modify: `src/modules/workspace/ui/index.ts`, `src/modules/workspace/workspace.module.ts`, `src/modules/workspace/workspace.commands.ts:133-140`, `src/modules/workspace/ui/AllProjects.tsx`, `src/modules/workspace/README.md`, `CHANGELOG.md`, `CHANGELOG.es.md`

**Interfaces:**
- Consumes: `Wordmark` from `@/ui` (Task 1); `NewProjectColumn`, `RecentColumn`, `AllProjects` (unchanged APIs); `workspaceRef` → `ui` (store with `start: StartView`) and `recents` (`load()`, `refresh()`).
- Produces: `StartScreen()` (no props), contributed as `{ id: "workspace.start", component: StartScreen }` to `appOverlays`.

- [ ] **Step 1: Write `StartScreen`.** It carries over `StartDialogHost`'s logic: return `null` when `start === "hidden"`, and refresh recents in an effect when shown, now as `recents.refresh().catch(...)` logged through `createLogger("workspace.start")`. The layout:
  - Root: `pointer-events-auto absolute inset-0 flex flex-col overflow-y-auto bg-background text-foreground`. It must enable pointer events, because the overlay layer has them off.
  - Header: `<Wordmark/>` on the left. On the right, an `IconButton` labelled "Close" (lucide `X`) that sets `start: "hidden"`.
  - Body: centered, `mx-auto w-full max-w-[880px] px-4 py-6`. For `all`, `<AllProjects/>`. Otherwise `grid gap-6 grid-cols-1 sm:grid-cols-[240px_1fr]` with `<NewProjectColumn/>` and `<RecentColumn/>`.
  - Esc closes it through a `keydown` listener on `document`, as `Dialog` does, with `role="dialog"`, `aria-modal="true"` and `aria-label="Cloudy Clip"` on the root.
- [ ] **Step 2: Wire it in.**
  - Delete `StartDialogHost.tsx` and export `StartScreen` from `ui/index.ts`.
  - In `workspace.module.ts`, contribute `StartScreen`.
  - Replace `void core.recents.load();` with `await core.recents.load();` followed by `await core.recents.refresh().catch((error: unknown) => log.warn("Could not check the recent files", error));`. `load()` already catches its own errors, so the start screen has its rows and their gone state on the first paint.
- [ ] **Step 3: Small edits.**
  - In `AllProjects.tsx`, replace `h-[400px]` with `min-h-[400px] flex-1`, so it fills the screen and its list scrolls.
  - In `workspace.commands.ts`, change `showStart`'s TSDoc and description from "start dialog" to "start screen".
- [ ] **Step 4: Docs.**
  - In `src/modules/workspace/README.md`, replace "start dialog" with "start screen" throughout. The Contributes line names `StartScreen`, and the `ui/` file list drops `StartDialogHost` for `StartScreen`.
  - Add one Invariant to the README: "At launch the start screen covers the whole window; the editor mounts behind it, and closing it (Esc, Close) shows the empty project."
  - In `CHANGELOG.md`, under `## [Unreleased]` → `### Changed` (add the heading after its `### Added` list if it is missing), add: "The app opens on a full-window start screen (new project, recent projects, open a file) instead of a dialog over an empty editor, with a quiet seal while it loads." Add the same entry in Spanish to `CHANGELOG.es.md` under `### Cambiado`.
- [ ] **Step 5: Verify.**
  - Run `pnpm typecheck && pnpm lint && pnpm test`; expected: all pass.
  - Then `pnpm tauri dev` and check Review Focus 2–5 by hand: launch, Ctrl+N then Esc, `media_import` from an agent into the empty project while the screen is up (`workspace_new` hides it through `opened()`, so it doesn't test the subscription), and a 360 px window.
- [ ] **Step 6: Commit**

```bash
git add src/modules/workspace CHANGELOG.md CHANGELOG.es.md
git commit -m "feat(workspace): open on a full-window start screen"
```
