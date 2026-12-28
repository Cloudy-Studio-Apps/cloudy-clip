# collab

Connected agents as collaborators, shaped so people can join later (`CollaboratorKind` has `human`). Each agent shows up with an avatar and name, and works next to the user without disturbing them: its own playhead and undo live in `preview` and `core`; this module tracks who is here, what they may do and where they are working.

- **Tier:** feature
- **Requires:** `project` (who has which composition open), `preview` (`clockFor`, `dropClock`), `timeline` (selection for `collab_get_user_context`)
- **Contributes:** `topBarItems` (`collab.status`, `collab.avatars`), `appOverlays` (`collab.pointers`), `timelineOverlays` (`collab.playheads`, `scopes: ["all", "sound"]`), the commands and tool below; `ctx.mcp.observe`; `history.scopeUndo` (from here on Ctrl+Z means the user's own steps) and `history.nameActors`.
- **API:** `CollabApi`: `store` (`CollabState`: `collaborators`, `blocked`, `followed`).
- **Commands:** `collab.setAccess { actor, access }`, `collab.setPaused { actor, paused }`, `collab.setBlocked { actor, blocked }`, `collab.follow { actor | null }`. Not MCP tools: only the user decides these.
- **Tools:** `collab_get_user_context`: the user's open composition, playhead, whether they are playing, their selection.
- **Files:**
  - `collab.observer.ts`: the `McpObserver`. Joins agents, names steps, refuses calls with `collab.disconnected`, `collab.paused` or `collab.view_only`. Refused calls don't count as activity.
  - `collab.presence.ts`: tells an agent when the user undid its step (sent with its next reply), and checks agents every second: resting after 4 s without a call (pointer, outline and playhead fade out until the next call, keeping their place so the arrow glides from there), idle after 2 min, gone after 15 min, when their steps pass to the user and their playhead is dropped.
  - `collab.notes.ts`: messages owed to agents.
  - `collab.follow.ts`: while following, the user's playhead and timeline go where the agent's playhead goes, into the composition the agent has open. Off by default. Any other time on the user's clock, or play, ends it: scrubs never reach the bus, so the clock is the only place to see them.
  - `logic/identify.ts`, `logic/activity.ts`, `logic/prune.ts`: name and color of a client; a sentence for a tool; who has been quiet too long.
  - `logic/targets.ts`, `logic/locate.ts`: what an agent is touching (from a tool's name, then the fields a command changed) and where that is on screen. A clip no page has rendered gives the timeline's nearest edge; a clip in a composition the user doesn't have open gives that composition's tab, then its Library tile; a card or section not on screen gives its panel, then its rail tab. Other modules only mark elements with `data-collab-target` (`clip:`, `media:`, `panel:`, `inspector:`), so they import nothing from here.
  - `ui/`: `AgentPointers` (app overlay: an arrow and label per agent, moved with `transform`), `AgentPlayheads` (timeline overlay: a dashed line per agent, and an outline on the clip it is on, by a CSS rule on `data-collab-target`, so it holds for clips the timeline hasn't rendered yet), `CollabAvatars` (top bar, right; at most five agents, those at work next to the user; with more, the row fades out; opens `CollabPanel`, which lists everyone), `AgentStatusStrip` (top bar, center, while an agent works), `AgentControls`, `CollabAvatar`, `ClaudeMark`, `collab.status.ts`.
- **Rules:**
  - Stop and Pause can't interrupt: the running call finishes, later ones are refused.
  - An agent's call names its undo step with the tool's `label` (a `commandTool`'s is the command's own, "Group corrections"), else from the tool name ("Group tint"); a failed call is told to the user by that same name; the live activity text always comes from the tool name.
  - Disconnect refuses calls until the user reconnects or the app restarts. `blocked` is apart from `collaborators` so it outlives them. It doesn't close the MCP session.
  - An agent joins on `mcp://connected`. Clients on the stateless protocol send no such event, so they join on their first call.
  - The actor key comes from Rust (`src-tauri/src/mcp/actors.rs`), which keeps it stable across reconnects. A second agent with the same client name that has been silent for 300 s can be mistaken for a reconnect. The server stops at protocol `2025-11-25` (`SUPPORTED_VERSIONS` in `server.rs`): `2026-07-28` has no sessions and nothing else tells two instances of a client apart, so clients on it would all be one collaborator per name. A client that connected to an older build must reconnect.
  - A script is one collaborator per client name, however many sessions it opens: a request with no User-Agent, or an HTTP library's default one (`LIBRARY_AGENTS` in `server.rs`), is keyed by name alone. So Pause, Disconnect and undo hold across its runs. Two scripts of one name share a key, and so do two agents that send a library's User-Agent.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
collab.commands.ts  # setAccess: Sets what a collaborator may do: edit the project, or only read it. Also setPaused, setBlocked, follow, collabCommands.
collab.follow.ts  # While `followed` is set, the user's playhead and timeline go where that agent's playhead goes, in the composition the agent has open.
collab.mcp.ts  # MCP tools.
collab.module.ts  # Connected agents as collaborators: presence, access, and their place in the app.
collab.notes.ts  # Creates the messages owed to agents.
collab.observer.ts  # Keeps the collaborators up to date with agents' calls, and refuses what the user forbade.
collab.presence.ts  # Tells an agent when the user undoes its step, and retires agents gone quiet.
collab.ref.ts  # Handle of the collab module: pass it to `require` / `useModule`.
collab.store.ts  # Creates the collaborators of one kernel, with the local user in them.
collab.types.ts  # Types: CollaboratorKind, CollabAccess, CollabTarget, CollabActivity, Collaborator, PointerSpot, CollabState, CollabApi, +4.
index.ts  # Collab module: connected agents as collaborators.
logic/
  activity.ts  # A sentence for a tool, from its name: `timeline_trim_clip` is "Trimming a clip" while it runs and "Trim clip" once done.
  identify.ts  # How a client appears: a known one by its brand; a second of one name gets a number.
  locate.ts  # The spot on screen for a target.
  prune.ts  # Which agents have been quiet too long.
  targets.ts  # changesTarget: What a command changed, as a place on screen. Also toolTarget.
ui/
  AgentControls.tsx  # What the user can do about one agent.
  AgentPlayheads.tsx  # Where each agent is in time, and the clip it is working on.
  AgentPointer.tsx  # Where each agent is working, across the whole app.
  AgentStatusStrip.tsx  # Shown while an agent is working, with a way to stop it.
  ClaudeMark.tsx  # Claude's mark, for an agent's avatar and pointer.
  CollabAvatar.tsx  # A collaborator's face.
  CollabAvatars.tsx  # Everyone in the project, like a shared doc.
  CollabPanel.tsx  # Who is in this project and what the user can do about them.
  collab.status.ts  # The line under a collaborator's name.
  index.ts  # What this folder exports.
```

<!-- file-tree:end -->
