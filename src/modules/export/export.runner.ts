import { notify } from "@/core";
import { reversedMedia, shownMasks, usedMedia } from "./logic/sources";
import { frameCount, frameTime } from "./logic/timing";
import { formatInfo } from "./logic/presets";
import { withCorrection } from "./logic/correction";
import { beginExport, cancelExport, finishExport, revealFile, sendFrame } from "./export.service";
import type { ExportJob, ExportRunner, ExportSpec, ExportStatus, RunnerDeps } from "./export.types";

/** Thrown out of a job that was cancelled. */
class Cancelled extends Error {}

/** `work`'s result, or Cancelled as soon as `signal` aborts (the work itself runs on). */
function unlessAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new Cancelled());
  const aborted = new Promise<never>((_, reject) =>
    signal.addEventListener("abort", () => reject(new Cancelled()), { once: true }),
  );
  return Promise.race([work, aborted]);
}

/** Runs the queue, one export at a time, outside the bus: an export takes minutes. */
export function createExportRunner({
  queue,
  preview,
  media,
  log,
  matcher,
  maskSource,
}: RunnerDeps): ExportRunner {
  let running = false;
  let disposed = false;
  /** The job at work, its FFmpeg, and what stops its measuring. */
  let active: { id: string; nativeId: string | null; abort: AbortController } | null = null;

  // A cancelled job stays cancelled, whatever was under way when it happened.
  const update = (id: string, patch: Partial<ExportJob>) =>
    queue.setState(({ jobs }) => ({
      jobs: jobs.map((job) =>
        job.id === id && job.status !== "cancelled" ? { ...job, ...patch } : job,
      ),
    }));
  const jobOf = (id: string) => queue.getState().jobs.find((job) => job.id === id);
  const stopped = (id: string) => disposed || jobOf(id)?.status === "cancelled";
  const enter = (id: string, status: ExportStatus, message?: string) =>
    update(id, { status, progress: 0, message });

  /**
   * Makes sure the preview knows how this webview draws video (it measures once and the renderer
   * corrects video layers with it). When it can't be measured, the export goes on and says so.
   */
  async function checkVideoLevels(): Promise<void> {
    try {
      await preview.videoLevels();
    } catch (error) {
      log.warn("Could not measure video levels", error);
      notify("info", "Colors of this export may look a little flat.");
    }
  }

  /**
   * A file that plays through a proxy gets its full-size copy first. Cancelling stops the wait at
   * once; the copies and masks go on being made for the next time.
   */
  async function prepareSources(job: ExportJob, signal: AbortSignal): Promise<void> {
    const videos = [...usedMedia(job.project, job.compositionId, job.range)].filter(
      (id) => job.project.media[id]?.kind === "video",
    );
    const proxied = videos.filter((id) => media.getProbe(id)?.proxy?.state === "ready");
    const reversed = [...reversedMedia(job.project, job.compositionId, job.range)];
    const masked = shownMasks(job.project, job.compositionId, job.range).flatMap(
      ({ clip, mask }) => {
        const source = maskSource(mask.shape.kind);
        return source ? [{ clip, mask, source }] : [];
      },
    );
    const count = proxied.length + reversed.length + masked.length;
    if (!formatInfo(job.spec.format).picture || count === 0) return;
    if (count > masked.length) enter(job.id, "preparing", "Preparing full-size copies");
    for (const [index, id] of proxied.entries()) {
      await unlessAborted(
        media.prepareMaster(id, (progress) =>
          update(job.id, { progress: (index + progress) / proxied.length }),
        ),
        signal,
      );
      if (stopped(job.id)) throw new Cancelled();
    }
    for (const [index, id] of reversed.entries()) {
      await unlessAborted(
        media.prepareReversed(id, true, (progress) =>
          update(job.id, { progress: (index + progress) / reversed.length }),
        ),
        signal,
      );
      if (stopped(job.id)) throw new Cancelled();
    }
    if (masked.length > 0) enter(job.id, "preparing", "Preparing auto masks");
    for (const [index, { clip, mask, source }] of masked.entries()) {
      const options = { reversed: clip.speed?.reversed === true };
      await unlessAborted(
        source.prepare(clip, mask, options, (progress) =>
          update(job.id, { progress: (index + progress) / masked.length }),
        ),
        signal,
      );
      if (stopped(job.id)) throw new Cancelled();
    }
  }

  /**
   * With match target, measures the mix and returns the job's spec with the correction that brings
   * it to the delivery target; the job's document is never changed. Otherwise the spec as it is.
   */
  async function matchedSpec(job: ExportJob, signal: AbortSignal): Promise<ExportSpec> {
    if (!job.matchTarget) return job.spec;
    const match = matcher();
    if (!match) throw new Error("Nothing here can match the delivery target.");
    enter(job.id, "measuring", "Measuring the mix");
    const { duration, sound, mix } = job.spec;
    const correction = await match.match({
      project: job.project,
      compositionId: job.compositionId,
      spec: { duration, sound, mix },
      onProgress: (progress) => update(job.id, { progress }),
      signal,
    });
    if (stopped(job.id)) throw new Cancelled();
    log.info(`${job.file}: master ${correction.gainDb} dB to match the target`);
    return withCorrection(job.spec, correction);
  }

  async function renderFrames(job: ExportJob, frameUrl: string): Promise<void> {
    const { fps } = job.spec;
    const total = frameCount(job.range, fps);
    await checkVideoLevels();
    const renderer = preview.createRenderer({
      project: job.project,
      compositionId: job.compositionId,
      mediaUrl: media.masterUrl,
      reversedUrl: (id) => media.reversedUrl(id, true),
    });
    try {
      for (let n = 0; n < total; n++) {
        if (stopped(job.id)) throw new Cancelled();
        const pixels = await renderer.frameAt(frameTime(job.range, fps, n));
        await sendFrame(frameUrl, pixels);
        update(job.id, { progress: (n + 1) / total });
      }
    } finally {
      renderer.dispose();
    }
  }

  async function run(job: ExportJob): Promise<void> {
    active = { id: job.id, nativeId: null, abort: new AbortController() };
    try {
      await prepareSources(job, active.abort.signal);
      if (stopped(job.id)) throw new Cancelled();
      const spec = await matchedSpec(job, active.abort.signal);
      if (stopped(job.id)) throw new Cancelled();
      const { jobId, frameUrl } = await beginExport(spec);
      active.nativeId = jobId;
      if (stopped(job.id)) throw new Cancelled();
      if (formatInfo(job.spec.format).picture) {
        enter(job.id, "rendering");
        await renderFrames(job, frameUrl);
      }
      if (stopped(job.id)) throw new Cancelled();
      enter(job.id, "finishing");
      const path = await finishExport(jobId);
      active.nativeId = null;
      update(job.id, { status: "done", progress: 1, path, message: undefined });
      const stems = job.stems?.length ?? 0;
      notify(
        "info",
        stems > 0
          ? `${job.file} and ${stems} ${stems === 1 ? "stem" : "stems"} are ready`
          : `${job.file} is ready`,
      );
      if (job.reveal) await revealFile(path).catch((error) => log.warn("Reveal failed", error));
    } catch (error) {
      if (active.nativeId) await cancelExport(active.nativeId).catch(() => undefined);
      if (error instanceof Cancelled || stopped(job.id)) {
        update(job.id, { status: "cancelled", message: undefined });
        return;
      }
      const message = error instanceof Error ? error.message : describe(error);
      log.error(`Export of ${job.file} failed`, error);
      update(job.id, { status: "failed", message });
      notify("error", `${job.file} failed: ${message}`);
    } finally {
      active = null;
    }
  }

  async function drain(): Promise<void> {
    if (running) return;
    running = true;
    for (;;) {
      const next = queue.getState().jobs.find((job) => job.status === "waiting");
      if (!next || disposed) break;
      await run(next);
    }
    running = false;
  }

  return {
    start() {
      void drain();
    },
    async cancel(id) {
      update(id, { status: "cancelled", message: undefined });
      if (active?.id === id) active.abort.abort();
      if (active?.id === id && active.nativeId) await cancelExport(active.nativeId);
    },
    dispose() {
      disposed = true;
      active?.abort.abort();
      if (active?.nativeId) void cancelExport(active.nativeId);
    },
  };
}

/** A native error's message. */
function describe(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message);
  }
  return String(error);
}
