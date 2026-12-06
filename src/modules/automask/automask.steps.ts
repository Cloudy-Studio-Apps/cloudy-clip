import type { AutoPrompt } from "@/modules/project";
import type {
  AutomaskService,
  FrameScore,
  MadeMatte,
  PromptInput,
  Segment,
  TrackEvent,
  Want,
} from "./automask.types";

export const promptOf = (p: AutoPrompt): PromptInput => ({
  atUs: p.at,
  points: p.points,
  box: p.box,
});

/** A failure's message (the native side rejects with `{ code, message }`). */
export function messageOf(error: unknown): string {
  return typeof error === "object" && error !== null && "message" in error
    ? String(error.message)
    : String(error);
}

/**
 * Tracks a segment of a want, unless it is there already (`scores` has frames for it). `onStart`
 * is called when tracking really starts, `onFrame` with each frame.
 */
export async function trackSegment(
  service: AutomaskService,
  { mediaId, shape }: Want,
  segment: Segment,
  onStart: () => void,
  onFrame: (event: TrackEvent) => void,
): Promise<void> {
  if ((await service.scores(mediaId, [segment.name])).length > 0) return;
  onStart();
  const input = {
    name: segment.name,
    fromUs: segment.from,
    toUs: segment.to,
    start: segment.start && promptOf(segment.start),
    end: segment.end && promptOf(segment.end),
  };
  await service.track(mediaId, input, shape.quality, onFrame);
}

/** Makes a video want's matte (and reversed copy) from its tracked segments, with their scores. */
export async function makeMatte(
  service: AutomaskService,
  want: Want,
  onProgress: (progress: number) => void,
): Promise<{ matte: MadeMatte; scores: FrameScore[] }> {
  const { mediaId, shape } = want;
  const range = shape.range!;
  const names = want.segments.map((s) => s.name);
  const files = await service.makeMatte(
    mediaId,
    want.matte,
    names,
    range.from,
    range.to,
    shape.refine,
    want.reversed,
    onProgress,
  );
  const scores = await service.scores(mediaId, names);
  const matte = {
    name: files.name,
    from: range.from,
    to: range.to,
    still: false,
    prompts: want.shape.prompts,
  };
  return { matte: files.reversed ? { ...matte, reversed: files.reversed } : matte, scores };
}

/** Makes a still want's one matte picture from its first prompt. */
export async function makeStill(service: AutomaskService, want: Want): Promise<MadeMatte> {
  const { mediaId, shape } = want;
  const prompt = promptOf(shape.prompts[0]!);
  const name = await service.makeStill(mediaId, want.matte, prompt, shape.quality, shape.refine);
  return { name, from: 0, to: 0, still: true, prompts: want.shape.prompts };
}
