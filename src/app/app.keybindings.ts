import {
  appPages,
  EDITOR_PAGE,
  keybindings,
  matchKeybinding,
  pagesRef,
  type Kernel,
  isShortcut,
} from "@/core";
import { inPopup } from "@/ui";

/**
 * Runs the `keybindings` point on `window`. Each binding maps to a command, so shortcuts,
 * buttons and agents all go through the bus. Space on a button reached with the keyboard is that button's.
 * Returns an uninstall function.
 */
export function installKeybindings(kernel: Kernel): () => void {
  /** What the last press was on, until Tab moves the focus. */
  let pressed: Node | null = null;
  const onPress = (e: PointerEvent) => {
    pressed = e.target instanceof Node ? e.target : null;
  };
  const onTab = (e: KeyboardEvent) => {
    if (e.key === "Tab") pressed = null;
  };
  /**
   * Whether Space is for the focused button: one reached with Tab, or given the focus in a popover or
   * menu. One that was only clicked keeps the focus too, and leaves Space to playback. `:focus-visible`
   * can't tell: WebKit sets it on a clicked button before it sends the key.
   */
  const pressesButton = ({ key, target }: KeyboardEvent) => {
    const button =
      key === " " && target instanceof Element && target.closest("button, [role=button]");
    return button && (!pressed || (inPopup(button) && !button.contains(pressed)));
  };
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
