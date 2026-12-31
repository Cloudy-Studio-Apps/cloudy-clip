/** Redraws clips' pictures through mixes (`clipMixes`), each on canvases the size of the clip's own box. */
import { createLogger, type Micros, radians } from "@/core";
import type { MixClip } from "@/modules/junction";
import type { Clip, ClipPlacement, ProjectFormat, ProjectState } from "@/modules/project";
import { shrinkFor, sized } from "../logic/clipmix";
import type { ClipMix } from "../preview.types";
import { createMixGpuHost, runMix } from "./engine.mixrun";
import type {
  ClipCanvases,
  ClipMixStep,
  ClipSurface,
  MixGpuHost,
  SurfaceBox,
} from "./engine.types";

const log = createLogger("preview.clipmix");
const NONE: readonly ClipMixStep[] = [];
/** For small views, which never open a context of their own. */
const WITHOUT_GPU = createMixGpuHost(undefined, false, () => undefined);

/** A transparent 2D canvas. Never `willReadFrequently`: it draws video black on WebKitGTK. */
function context(): CanvasRenderingContext2D {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) throw new Error("2D canvas is not available");
  return ctx;
}

/**
 * Takes a clip's picture through its mixes. `steps` says which; `open` gives the canvas to paint it on, as
 * large as its box where it lands (its bounds when turned, and what it paints past them) plus the room the first
 * mix asks for, so what is outside the frame is there too; `run` mixes it. Canvases are kept by clip path and
 * sized only when its box changes; `sweep`, once a frame is drawn, lets go of those it didn't use.
 */
export class ClipMixer {
  /** Whether a failing mix was already reported, so a broken plugin logs once, not every frame. */
  reported = false;
  private readonly sets = new Map<string, ClipCanvases>();
  /** What a mix from nothing starts from: one clear pixel, stretched over any canvas. */
  private nothing: HTMLCanvasElement | undefined;

  /** What redraws a clip at a time, in order; most clips have nothing, and make nothing. One that throws is left out. */
  steps(
    mixes: readonly ClipMix[],
    clip: Clip,
    time: Micros,
    project: ProjectState,
  ): readonly ClipMixStep[] {
    let steps = NONE;
    for (const { id, at } of mixes) {
      try {
        const frame = at(clip, time, project);
        if (frame) steps = [...steps, { name: id, ...frame }];
      } catch (error) {
        this.report(id, error);
      }
    }
    return steps;
  }

  /**
   * The canvas for the picture placed at `place`; `kx` and `ky` are the target's px per output px. `scale` is how
   * many times its size at a scale of 1 it has, and `overflow` how far past its place it paints, in output px.
   * `density` is how many px it is painted with for each of the target's (a clip in space, close or far).
   */
  open(
    path: string,
    steps: readonly ClipMixStep[],
    place: ClipPlacement,
    kx: number,
    ky: number,
    scale: number,
    overflow = 0,
    density = 1,
  ): ClipSurface {
    const { steps: roomy, clip, box } = this.plan(steps, place, kx, ky, scale, overflow, density);
    const set = { contexts: this.sets.get(path)?.contexts ?? [], used: 0, steps: roomy, clip };
    this.sets.set(path, set);
    return this.surface(set, box, set.steps[0]?.room);
  }

  /** What `open` gives a picture with no steps, without a canvas. */
  box(place: ClipPlacement, kx: number, ky: number, overflow: number, density: number): SurfaceBox {
    return this.plan(NONE, place, kx, ky, 1, overflow, density).box;
  }

  /** A clip's surface before the room of its first step, and the rooms, all in px of its canvases. */
  private plan(
    steps: readonly ClipMixStep[],
    place: ClipPlacement,
    kx: number,
    ky: number,
    scale: number,
    overflow: number,
    density: number,
  ): Pick<ClipCanvases, "steps" | "clip"> & { box: SurfaceBox } {
    const turn = radians(place.rotation);
    const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
    const width = (cos * place.width + sin * place.height + 2 * overflow) * kx;
    const height = (sin * place.width + cos * place.height + 2 * overflow) * ky;
    const whole: MixClip = {
      width: place.width * kx,
      height: place.height * ky,
      scale,
      box: { x: place.cx * kx - width / 2, y: place.cy * ky - height / 2, width, height },
    };
    const roomy = steps.flatMap((step) => {
      const room = this.roomFor(step, whole);
      return room ? [{ step, room }] : [];
    });
    const total = (axis: "x" | "y") => roomy.reduce((sum, { room }) => sum + 2 * room[axis], 0);
    const shrink = shrinkFor(
      Math.max(1, width + total("x")),
      Math.max(1, height + total("y")),
      2 + 2 * roomy.length,
      density,
    );
    const clip = sized(whole, shrink);
    const rooms = roomy.map(({ step, room }) => ({
      step,
      room: { x: Math.ceil(room.x * shrink), y: Math.ceil(room.y * shrink) },
    }));
    const box = {
      kx: kx * shrink,
      ky: ky * shrink,
      shrink,
      // Whole px, so it lands without being resampled, and one more, so a clip that moves by parts of
      // one keeps its canvases.
      left: Math.floor(clip.box.x),
      top: Math.floor(clip.box.y),
      width: Math.ceil(clip.box.width) + 1,
      height: Math.ceil(clip.box.height) + 1,
    };
    return { steps: rooms, clip, box };
  }

  /** The picture painted on what `open` gave for this path, after every step. */
  run(
    path: string,
    painted: ClipSurface,
    format: ProjectFormat,
    gpu: MixGpuHost = WITHOUT_GPU,
  ): ClipSurface {
    const set = this.sets.get(path)!;
    painted.ctx.setTransform(1, 0, 0, 1, 0, 0);
    let picture = painted;
    set.steps.forEach(({ step, room }, i) => {
      if (i > 0 && (room.x > 0 || room.y > 0)) {
        const wider = this.surface(set, picture, room);
        wider.ctx.drawImage(picture.ctx.canvas, room.x, room.y);
        picture = wider;
      }
      const b = picture.ctx.canvas;
      let a = (this.nothing ??= this.pixel());
      if (step.from === "clip") {
        // A copy: a mix may draw into `b`.
        const copy = this.surface(set, picture).ctx;
        copy.drawImage(b, 0, 0);
        a = copy.canvas;
      }
      const result = this.surface(set, picture);
      const { kx, ky, left, top } = result;
      const { box } = set.clip;
      const clip = { ...set.clip, box: { ...box, x: box.x - left, y: box.y - top } };
      runMix(result.ctx, a, b, { ...step, clip, format, kx, ky }, gpu, this);
      picture = result;
    });
    return picture;
  }

  /** Lets go of the canvases of clips not drawn since the last call. */
  sweep(): void {
    for (const [path, set] of this.sets) {
      if (set.used === 0) {
        for (const { canvas } of set.contexts) canvas.width = canvas.height = 0;
        this.sets.delete(path);
      }
      set.used = 0;
    }
  }

  dispose(): void {
    for (const set of this.sets.values()) set.used = 0;
    this.sweep();
  }

  /** The room a step asks for; undefined, and told, for one that can't say. */
  private roomFor({ name, reach }: ClipMixStep, clip: MixClip) {
    try {
      const { x, y } = reach?.(clip) ?? { x: 0, y: 0 };
      if (x >= 0 && y >= 0 && Number.isFinite(x + y)) return { x, y };
      throw new Error(`It asks for a room of ${x} by ${y}`);
    } catch (error) {
      this.report(name, error);
      return undefined;
    }
  }

  private report(name: string, error: unknown): void {
    if (this.reported) return;
    this.reported = true;
    log.error(`"${name}" can't redraw a clip; it is drawn without it`, error);
  }

  /** The next canvas of a set, clear, over the same place as `box` with room around it. */
  private surface(
    set: ClipCanvases,
    { kx, ky, shrink, left, top, width, height }: SurfaceBox,
    room = { x: 0, y: 0 },
  ): ClipSurface {
    const ctx = (set.contexts[set.used++] ??= context());
    const box = {
      kx,
      ky,
      shrink,
      left: left - room.x,
      top: top - room.y,
      width: width + 2 * room.x,
      height: height + 2 * room.y,
    };
    const { canvas } = ctx;
    if (canvas.width !== box.width) canvas.width = box.width;
    if (canvas.height !== box.height) canvas.height = box.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, box.width, box.height);
    return { ctx, ...box };
  }

  private pixel(): HTMLCanvasElement {
    const { canvas } = context();
    canvas.width = canvas.height = 1;
    return canvas;
  }
}
