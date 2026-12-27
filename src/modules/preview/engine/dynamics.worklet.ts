/** Audio worklet that runs a chain's gates, compressors, de-essers, limiters and ducking. */

import { createEffectRunner } from "../logic/effects";
import type { DynamicsCommand } from "../preview.types";

/** The worklet scope has no DOM types; this is the little of it the processor uses. */
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare const sampleRate: number;
declare function registerProcessor(
  name: string,
  processor: new (options: {
    processorOptions: { effect: DynamicsCommand };
  }) => AudioWorkletProcessor,
): void;

/**
 * One dynamics effect of any kind (compressor, gate, de-esser, limiter, duck) on a stereo bus: a
 * thin wrapper over `createEffectRunner` (`logic/effects.ts`). It starts with
 * `processorOptions.effect`; each message is the effect's new settings (`DynamicsCommand`). Input 0
 * is the sound, input 1 a duck's key. A mono input feeds both sides; a missing one is silence.
 */
/** How often a compressor's gain reduction is posted: about 30 times a second, not per block. */
const POST_EVERY = 1 / 30;

/** What a missing input or output reads as, made once so a block allocates nothing. */
const NONE: Float32Array[] = [];

class DynamicsProcessor extends AudioWorkletProcessor {
  private readonly runner = createEffectRunner(sampleRate);
  private silent = new Float32Array(128);
  /** Seconds of sound since the last post, and the last value posted. */
  private since = 0;
  private posted = 0;

  constructor(options: { processorOptions: { effect: DynamicsCommand } }) {
    super();
    this.runner.set(options.processorOptions.effect);
    this.port.onmessage = ({ data }: MessageEvent<DynamicsCommand>) => this.runner.set(data);
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const out = outputs[0] ?? NONE;
    const outLeft = out[0];
    if (!outLeft) return true;
    const outRight = out[1] ?? outLeft;
    if (this.silent.length < outLeft.length) this.silent = new Float32Array(outLeft.length);
    const sound = inputs[0] ?? NONE;
    const key = inputs[1] ?? NONE;
    const left = sound[0] ?? this.silent;
    const keyLeft = key[0] ?? this.silent;
    this.runner.process(left, sound[1] ?? left, keyLeft, key[1] ?? keyLeft, outLeft, outRight);
    this.since += outLeft.length / sampleRate;
    if (this.since >= POST_EVERY) {
      this.since = 0;
      // The peak reduction of the span; only a compressor reports, others stay at 0 and post nothing.
      const reduction = this.runner.takeReduction();
      if (reduction !== this.posted) this.port.postMessage((this.posted = reduction));
    }
    return true;
  }
}

registerProcessor("dynamics", DynamicsProcessor);
