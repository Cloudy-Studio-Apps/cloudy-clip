import { createStore } from "zustand/vanilla";
import type { Owners } from "./store.types";

/** Who asks for something at the same time (hiding a box, having the canvas): it holds while anyone does. */
export function createOwners() {
  const store = createStore<Owners>(() => ({ owners: [] }));
  return {
    store,
    set(owner: string, on: boolean) {
      const { owners } = store.getState();
      if (owners.includes(owner) === on) return;
      store.setState({ owners: on ? [...owners, owner] : owners.filter((o) => o !== owner) });
    },
  };
}
