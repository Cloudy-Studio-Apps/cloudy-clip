import type { StoreApi } from "zustand/vanilla";
import { notify, toAppError, type Logger } from "@/core";
import { makeMatte, makeStill, messageOf, trackSegment } from "./automask.steps";
import type {
  AutomaskJobs,
  AutomaskService,
  AutomaskStatus,
  AutomaskUi,
  FrameScore,
  MadeMatte,
  MaskJobState,
  ProblemSpan,
  Want,
  Waiter,
  Work,
} from "./automask.types";
import { frameOf, problemSpans } from "./logic/problems";
import { sameJob } from "./logic/status";

const EMPTY: MaskJobState = { state: "untracked", progress: 0, problems: [], scores: [] };
const keyOf = (w: { clipId: string; maskId: string }) => `${w.clipId}/${w.maskId}`;
/** A want's matte, with its reversed copy when it needs one. */
const matteKey = (w: Want) => (w.reversed ? `${w.matte}+reversed` : w.matte);

/**
 * The auto mask queue of one kernel: one step at a time, never two of the same name (the native
 * side refuses a second track of a running segment). A want's missing segments are tracked first
 * (a segment is there when `scores` has frames for it), then its matte is made and its problem
 * spans read. A matte whose segments are gone (the Cache folder moved) tracks them again, once.
 * A running segment no longer wanted is cancelled. A failure is told once and not
 * tried again until the want changes (or export asks for it).
 */
export function createAutomaskJobs(
  service: AutomaskService,
  status: StoreApi<AutomaskStatus>,
  ui: StoreApi<AutomaskUi>,
  log: Logger,
): AutomaskJobs {
  let wants: Want[] = [];
  /** Wants export waits for, by matte key. */
  const asked = new Map<string, { want: Want; waiters: Waiter[] }>();
  const present = new Set<string>();
  /** Matte keys whose segments were tracked again once because the matte found them missing. */
  const retracked = new Set<string>();
  const made = new Map<
    string,
    { matte: MadeMatte; scores: FrameScore[]; problems: ProblemSpan[] }
  >();
  /** Matte keys not started again: failed (with why) or cancelled (null). */
  const stopped = new Map<string, string | null>();
  let running: { name: string; want: Want; stopped: boolean } | null = null;
  let disposed = false;

  const patch = (key: string, next: Partial<MaskJobState>) =>
    status.setState(({ masks }) => ({
      masks: { ...masks, [key]: { ...(masks[key] ?? EMPTY), ...next } },
    }));
  /** Every mask wanting the same matte (a split clip's halves share their names). */
  const current = (w: Want) => wants.filter((x) => matteKey(x) === matteKey(w));
  const report = (w: Want, state: MaskJobState["state"], progress: number) => {
    // A cancelled matte still being made (it can't be stopped) stays shown as cancelled.
    if (stopped.has(matteKey(w))) return;
    for (const x of current(w)) patch(keyOf(x), { state, progress });
    for (const waiter of asked.get(matteKey(w))?.waiters ?? []) waiter.onProgress(progress);
  };
  const settle = (k: string, error?: Error) => {
    for (const waiter of asked.get(k)?.waiters ?? []) {
      if (error) waiter.reject(error);
      else waiter.resolve();
    }
    asked.delete(k);
  };
  /** Where a mask stands when nothing of its want is running. */
  const stateOf = (w: Want, job: MaskJobState = EMPTY): MaskJobState => {
    const done = made.get(matteKey(w));
    if (done) {
      const { matte: lastMatte, scores, problems } = done;
      return { ...job, lastMatte, scores, problems, state: "ready", progress: 1, error: undefined };
    }
    const why = stopped.get(matteKey(w));
    if (why) return { ...job, state: "failed", progress: 0, error: why };
    // Waiting in the queue, or cancelled (null): the last matte, if any, is still drawn.
    const idle = why === null ? "untracked" : "tracking";
    return { ...job, state: job.lastMatte ? "changed" : idle, progress: 0, error: undefined };
  };

  function nextWork(): Work | null {
    for (const want of [...[...asked.values()].map((a) => a.want), ...wants]) {
      const k = matteKey(want);
      if (made.has(k) || stopped.has(k)) continue;
      if (want.still) return { want, name: want.matte, step: "still" };
      const index = want.segments.findIndex((s) => !present.has(s.name));
      if (index >= 0) return { want, name: want.segments[index]!.name, step: "segment", index };
      return { want, name: k, step: "matte" };
    }
    return null;
  }

  async function work(item: Work): Promise<void> {
    const { want } = item;
    // Progress runs over the segments, then the matte.
    const steps = want.segments.length + 1;
    if (item.step === "still") {
      report(want, "refining", 0);
      return done(want, await makeStill(service, want), []);
    }
    if (item.step === "segment") {
      const at = (p: number) => (item.index + p) / steps;
      const segment = want.segments[item.index]!;
      await trackSegment(
        service,
        want,
        segment,
        () => report(want, "tracking", at(0)),
        (event) => {
          const live = { at: event.atUs, png: event.png };
          for (const x of current(want)) {
            ui.setState((s) => ({ live: { ...s.live, [keyOf(x)]: live } }));
          }
          report(want, "tracking", at(event.progress));
        },
      );
      present.add(segment.name);
      return;
    }
    report(want, "refining", (steps - 1) / steps);
    const made = await makeMatte(service, want, (p) =>
      report(want, "refining", (steps - 1 + p) / steps),
    );
    done(want, made.matte, made.scores);
  }

  function done(want: Want, matte: MadeMatte, scores: FrameScore[]): void {
    const k = matteKey(want);
    made.set(k, { matte, scores, problems: problemSpans(scores, frameOf(scores)) });
    retracked.delete(k);
    for (const x of current(want)) patch(keyOf(x), stateOf(x));
    settle(k);
  }

  function fail(want: Want, error: unknown): void {
    const k = matteKey(want);
    const message = messageOf(error);
    log.warn(`Auto mask ${k} failed`, error);
    stopped.set(k, message);
    for (const x of current(want)) patch(keyOf(x), stateOf(x, status.getState().masks[keyOf(x)]));
    notify("error", `An auto mask couldn't be made: ${message}`);
    settle(k, new Error(message));
  }

  async function pump(): Promise<void> {
    if (running || disposed) return;
    const item = nextWork();
    if (!item) return;
    const job = (running = { name: item.name, want: item.want, stopped: false });
    try {
      await work(item);
    } catch (error) {
      const k = matteKey(item.want);
      // A segment tracked into a Cache folder since moved away: track it again, once.
      if (item.step === "matte" && toAppError(error).code === "not_found" && !retracked.has(k)) {
        retracked.add(k);
        for (const s of item.want.segments) present.delete(s.name);
      } else if (!job.stopped && !disposed) fail(item.want, error);
    } finally {
      running = null;
      if (item.step === "segment") {
        const done = new Set([item.want, ...current(item.want)].map(keyOf));
        ui.setState(({ live }) => ({
          live: Object.fromEntries(Object.entries(live).filter(([k]) => !done.has(k))),
        }));
      }
      void pump();
    }
  }

  /** Cancels a running segment that no want (or export) needs any more. */
  function supersede(): void {
    if (!running || running.stopped || running.want.still) return;
    const name = running.name;
    if (!name.startsWith("seg-")) return; // a matte takes seconds and can't be stopped
    const needed = [...wants, ...[...asked.values()].map((a) => a.want)].some(
      (w) => !stopped.has(matteKey(w)) && w.segments.some((s) => s.name === name),
    );
    if (needed) return;
    running.stopped = true;
    void service.cancel(name).catch(() => undefined);
  }

  function want(next: Want[]): void {
    wants = next;
    const keys = new Set(next.map(keyOf));
    const active = running && !running.stopped ? running.want : null;
    const isActive = (w: Want) => active !== null && matteKey(active) === matteKey(w);
    const masks = status.getState().masks;
    const out: Record<string, MaskJobState> = {};
    for (const [k, job] of Object.entries(masks)) {
      out[k] = keys.has(k) ? job : { ...job, state: "untracked", progress: 0 };
    }
    for (const w of next) {
      const job = masks[keyOf(w)];
      // The running want keeps its progress.
      out[keyOf(w)] = job && isActive(w) ? job : stateOf(w, job);
    }
    // Most project edits change no mask: no new state, so nothing redraws.
    const outKeys = Object.keys(out);
    const same =
      outKeys.length === Object.keys(masks).length &&
      outKeys.every((k) => sameJob(masks[k], out[k]));
    if (!same) status.setState({ masks: out });
    supersede();
    void pump();
  }

  return {
    want,
    prepare(want, onProgress) {
      const k = matteKey(want);
      if (made.has(k)) return Promise.resolve();
      stopped.delete(k);
      return new Promise((resolve, reject) => {
        const entry = asked.get(k) ?? { want, waiters: [] };
        entry.waiters.push({ resolve, reject, onProgress });
        asked.set(k, entry);
        void pump();
      });
    },
    made(matte, reversed) {
      return (made.get(`${matte}+reversed`) ?? (reversed ? undefined : made.get(matte)))?.matte;
    },
    cancel(clipId, maskId) {
      const mine = (w: Want) => w.clipId === clipId && w.maskId === maskId;
      const open = [...wants, ...[...asked.values()].map((a) => a.want)].filter(
        (w) => mine(w) && !made.has(matteKey(w)) && !stopped.has(matteKey(w)),
      );
      const keys = new Set(open.map(matteKey));
      for (const k of keys) {
        stopped.set(k, null);
        settle(k, new Error("The auto mask was cancelled."));
      }
      // The work is shared: every mask wanting a stopped matte shows it stopped.
      const sharing = wants.filter((w) => keys.has(matteKey(w)));
      for (const w of [...open, ...sharing]) {
        patch(keyOf(w), stateOf(w, status.getState().masks[keyOf(w)]));
      }
      supersede();
      return keys.size;
    },
    retry(clipId, maskId) {
      for (const w of wants)
        if (w.clipId === clipId && w.maskId === maskId) stopped.delete(matteKey(w));
      want(wants);
    },
    dispose() {
      disposed = true;
      if (running?.name.startsWith("seg-"))
        void service.cancel(running.name).catch(() => undefined);
      for (const k of [...asked.keys()]) settle(k, new Error("Auto masks stopped."));
    },
  };
}
