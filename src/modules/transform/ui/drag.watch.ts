import type { RefObject } from "react";

/**
 * Watches the drags that start inside `root`: whether one runs (`running`), from the pointer's first
 * move until it is let go or cancelled, or Escape ends it. `onEnd` is called then. A press counts when
 * a tool took it (`preventDefault`), so a press on nothing isn't a drag.
 */
export function watchDrags(root: RefObject<Element | null>, onEnd: () => void) {
  let press: Event | null = null;
  let dragging = false;
  const listening = new AbortController();
  const { signal } = listening;
  const options = { capture: true, signal };
  const end = () => {
    press = null;
    if (!dragging) return;
    dragging = false;
    onEnd();
  };
  window.addEventListener(
    "pointerdown",
    (event) => {
      end();
      if (root.current?.contains(event.target as Node)) press = event;
    },
    options,
  );
  window.addEventListener(
    "pointermove",
    () => {
      if (press?.defaultPrevented) dragging = true;
    },
    options,
  );
  window.addEventListener("pointerup", end, options);
  window.addEventListener("pointercancel", end, options);
  // A drag that Escape ends stops the key at `window`; one that it leaves alone lets it reach the document.
  let taken = false;
  window.addEventListener(
    "keydown",
    ({ key }) => {
      if (key !== "Escape" || !dragging) return;
      taken = true;
      requestAnimationFrame(() => taken && end());
    },
    options,
  );
  document.addEventListener("keydown", () => (taken = false), options);
  return { running: () => dragging, stop: () => listening.abort() };
}
