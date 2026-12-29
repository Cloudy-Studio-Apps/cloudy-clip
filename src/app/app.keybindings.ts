import {
  appPages,
  EDITOR_PAGE,
  keybindings,
  matchKeybinding,
  pagesRef,
  type Kernel,
  isShortcut,
} from "@/core";

/**
 * Runs the `keybindings` point on `window`. Each binding maps to a command, so shortcuts,
 * buttons and agents all go through the bus. Returns an uninstall function.
 */
export function installKeybindings(kernel: Kernel): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    const binding = matchKeybinding(kernel.points.get(keybindings), e);
    if (!binding || !isShortcut(e, binding.repeats)) return;
    // Plain keys edit the timeline, which a page covers, unless the page keeps playback going.
    const { active } = kernel.modules.require(pagesRef).store.getState();
    const keepsPlayback = kernel.points.get(appPages).find((p) => p.id === active)?.keepsPlayback;
    if (!binding.mod && active !== EDITOR_PAGE && !keepsPlayback) return;
    const action = binding.resolve();
    if (!action) return;
    e.preventDefault();
    void kernel.bus.execute(action.command, action.input);
  };
  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
}
