import type { Autosave, AutosaveDeps } from "./workspace.types";
import { workspaceConfig } from "./workspace.config";

/** Writes the document after changes settle, one write at a time. */
export function createAutosave({ store, worthWriting, write, onStatus }: AutosaveDeps): Autosave {
  let saved = store.getState();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let waitingSince: number | null = null;
  let writes: Promise<boolean> = Promise.resolve(true);

  function settle(): void {
    clearTimeout(timer);
    timer = undefined;
    waitingSince = null;
  }

  async function writeNow(force: boolean, asked: boolean): Promise<boolean> {
    const state = store.getState();
    if (!force && (state === saved || !worthWriting(state))) return true;
    onStatus("saving");
    try {
      await write(state);
      saved = state;
      onStatus("saved");
      return true;
    } catch (error) {
      onStatus("failed", error, asked);
      return false;
    }
  }

  function enqueue(force: boolean, asked: boolean): Promise<boolean> {
    settle();
    writes = writes.then(() => writeNow(force, asked));
    return writes;
  }

  const stop = store.subscribe((state) => {
    if (state === saved) return;
    const now = Date.now();
    waitingSince ??= now;
    clearTimeout(timer);
    const left = workspaceConfig.autosave.maxWait - (now - waitingSince);
    timer = setTimeout(
      () => void enqueue(false, false),
      Math.min(workspaceConfig.autosave.debounce, left),
    );
  });

  return {
    flush: () => enqueue(false, true),
    save: () => enqueue(true, true),
    adopt(state) {
      settle();
      saved = state;
    },
    dispose() {
      settle();
      stop();
    },
  };
}
