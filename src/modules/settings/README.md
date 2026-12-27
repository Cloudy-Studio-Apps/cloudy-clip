# settings

The Settings window, for choices that belong to the user and the machine, not to a project. It opens from the gear in the top bar, the logo menu (Settings, next to File) or `Ctrl+,`, as a window, so the edit stays as it was. It knows nothing about what it holds: each section comes from another module.

- **Tier:** feature
- **Requires:** `workspace` (for `startScreenItems`)
- **Contributes:** overlay `settings.dialog`, top bar item `settings.button` (the gear, right), start screen item `settings.button` (the same gear, in the start screen's header), keybinding `settings.open`, and menu item `settings.open` at the menu's own level
- **API:** `store` (`{ open }`), `close()`
- **Points it reads:** `settingsSections` (`{ id, label, order, component }`). Plugins add sections here. The list of sections shows once there are two.
- **Commands:** `settings.open`, not undoable. It has no MCP tool: it would act on the user's screen.
- **Files:** `settings.points.ts`, `settings.store.ts`, `settings.commands.ts`, `ui/SettingsDialog.tsx`, `ui/SettingsButton.tsx`.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # What this folder exports.
settings.commands.ts  # settingsCommands: The commands of the settings module. Also openSettings.
settings.module.ts  # The Settings window.
settings.points.ts  # The sections of the Settings window.
settings.ref.ts  # Handle of the settings module: pass it to `require` / `useModule`.
settings.store.ts  # Creates the window's state of one kernel.
settings.types.ts  # Types: SettingsSection, SettingsState, SettingsApi.
ui/
  SettingsButton.tsx  # The gear in the top bar that opens Settings.
  SettingsDialog.tsx  # The Settings window: a list of the sections modules contribute, and the one picked.
  index.ts  # What this folder exports.
```

<!-- file-tree:end -->
