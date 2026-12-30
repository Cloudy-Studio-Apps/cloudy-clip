import {
  appPages,
  EDITOR_PAGE,
  keybindings,
  matchKeybinding,
  pagesRef,
  type Kernel,
  isShortcut,
} from "@/core";
import { isTab } from "@/ui";

/**
 * Runs the `keybindings` point on `window`. Each binding maps to a command, so shortcuts,
 * buttons and agents all go through the bus. Space on a button reached with the keyboard is that button's.
 * Returns an uninstall function.
 */
export function installKeybindings(kernel: Kernel): () => void {
  /** Whether the pointer was used since Tab last moved the focus. */
  let pressed = false;
  const onPress = () => {
    pressed = true;
  };
  const onTab = (e: KeyboardEvent) => {
    if (isTab(e)) pressed = false;
  };
  /**
   * Whether Space is for the focused button: only once Tab was used. One that was clicked, or got the focus
   * in a popover opened with the mouse, leaves Space to playback. `:focus-visible` can't tell: WebKit sets
   * it before it sends the key.
   */
  const pressesButton = ({ key, target }: KeyboardEvent) =>
    key === " " && !pressed && target instanceof Element && target.matches("button, [role=button]");
  const onKeyDown = (e: KeyboardEvent) => {
    if (pressesButton(e)) return;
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
  window.addEventListener("pointerdown", onPress, true);
  window.addEventListener("keydown", onTab, true);
  window.addEventListener("keydown", onKeyDown);
  return () => {
    window.removeEventListener("pointerdown", onPress, true);
    window.removeEventListener("keydown", onTab, true);
    window.removeEventListener("keydown", onKeyDown);
  };
}
