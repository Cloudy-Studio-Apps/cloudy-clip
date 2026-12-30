import { createStore } from "zustand/vanilla";
import type { CanvasOwners } from "./transform.types";

/** Who asks for something at the same time (hiding the box, having the canvas): it holds while anyone does. */
export function createOwners() {
  const store = createStore<CanvasOwners>(() => ({ owners: [] }));
  return {
    store,
    set(owner: string, on: boolean) {
      const { owners } = store.getState();
      if (owners.includes(owner) === on) return;
      store.setState({ owners: on ? [...owners, owner] : owners.filter((o) => o !== owner) });
    },
  };
}
