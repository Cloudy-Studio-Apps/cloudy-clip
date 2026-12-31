/**
 * Thrown by a runner without WebGL2: none at all, or a lost context that couldn't be made again.
 * A transition's or an animation's mix, or a clip in space, in a capture or an export also turns any GPU error into one (with its `cause`).
 */
export class GpuUnavailable extends Error {
  constructor(message = "WebGL2 is not available", options?: ErrorOptions) {
    super(message, options);
    this.name = "GpuUnavailable";
  }
}

/** Any error of a GPU run as a `GpuUnavailable` that says `what` needed it: it fails a capture or an export. */
export function gpuFailure(what: string, error: unknown): GpuUnavailable {
  const reason = error instanceof Error ? error.message : String(error);
  const how = error instanceof GpuUnavailable ? "needs" : "failed on";
  return new GpuUnavailable(`${what} ${how} the graphics card: ${reason}`, { cause: error });
}
