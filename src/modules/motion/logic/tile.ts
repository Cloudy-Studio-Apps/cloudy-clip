/** How a part shows in a tile: the clip's picture moved by `project`'s own functions, on a tile for a frame. */
import { clamp } from "@/core";
import {
  clipComposite,
  clipPlacement,
  clipTransform,
  createEmptyProject,
  formatOf,
  placedClip,
  projectConfig,
  type Clip,
  type ClipMotion,
  type EdgeBlock,
  type LoopBlock,
  type MotionPart,
} from "@/modules/project";
import { motionConfig } from "../motion.config";
import type { Block, ClipPicture, PartTile, TileScene, TileStep } from "../motion.types";

const { tile } = motionConfig;
/** The tile as the frame a picture is placed in. */
const FRAME = { width: tile.width, height: tile.height, fps: projectConfig.format.fps };
const S = 1_000_000;
const HOLD = tile.hold * S;
const LEAD = tile.lead * S;

/** Each part on its sample clip: an In plays and rests, an Out rests and plays, a Loop turns on and on. */
const PARTS: Record<MotionPart, PartTile> = {
  in: {
    length: (duration) => duration + HOLD,
    clock: (played, { duration }) => played % (duration + HOLD),
    at: (share, duration) => share * duration,
    steps: tile.steps.edge,
    rest: (duration) => duration,
  },
  out: {
    length: (duration) => LEAD + duration,
    clock: (played, { duration }) => played % (LEAD + duration + HOLD),
    at: (share, duration) => LEAD + share * duration,
    steps: tile.steps.edge.map(({ at, opacity }) => ({ at: 1 - at, opacity })),
    rest: () => 0,
  },
  loop: {
    length: () => Infinity,
    clock: (played, block) => played % (block.duration + ((block as LoopBlock).rest ?? 0)),
    at: (share, duration) => share * duration,
    steps: tile.steps.loop,
    rest: () => 0,
  },
};

/** No movement: the clip at rest, for None and for a part made of keyframes. */
const NOTHING: Block = {
  preset: "",
  duration: S,
  delay: 0,
  options: {},
  channels: [],
  ease: { kind: "linear" },
};

/** A clip that does nothing but this part. */
function sampleOf(part: MotionPart, block: Block): Clip {
  const alone = { ...block, delay: 0 } as EdgeBlock & LoopBlock;
  delete alone.times;
  return {
    id: "",
    trackId: "",
    kind: "",
    start: 0,
    sourceIn: 0,
    duration: PARTS[part].length(block.duration),
    props: {},
    motion: { [part]: alone } as ClipMotion,
  };
}

/** How much closer than the frame the tile is: more for a short movement. */
function closerFor({ channels }: Block): number {
  const far = channels
    .filter(({ field }) => field === "x" || field === "y")
    .flatMap((channel) =>
      "away" in channel ? [channel.away] : channel.points.map(({ value }) => value),
    );
  const most = Math.max(0, ...far.map(Math.abs));
  return most === 0 ? 1 : clamp(tile.closer.reach / most, 1, tile.closer.most);
}

/** The picture at rest: fitted in the tile, turned and stretched as the clip is, and centered whatever its pivot. */
function resting({ image, transform }: ClipPicture) {
  const place = (scale: number) =>
    clipPlacement(FRAME, image, { ...transform, x: 0, y: 0, scale, about: undefined });
  const { width, height, rotation } = place(1);
  const turn = (rotation * Math.PI) / 180;
  const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  const scale = Math.min(
    (tile.fill * tile.width) / (cos * width + sin * height),
    (tile.fill * tile.height) / (sin * width + cos * height),
  );
  const { cx, cy } = place(scale);
  return {
    transform: { ...transform, x: 0, y: 0, scale },
    dx: tile.width / 2 - cx,
    dy: tile.height / 2 - cy,
  };
}

/**
 * A part as its tile shows it. The still picture is faded steps toward the rest, evenly spaced (without
 * the part's curve), or, with `still`, that one moment over the clip at rest. Without a block, the clip at rest.
 */
export function tileScene(part: MotionPart, block: Block = NOTHING, still?: number): TileScene {
  const { clock, at, steps, rest } = PARTS[part];
  const { duration } = block;
  const project = createEmptyProject();
  const sample = sampleOf(part, block);
  const even = sampleOf(
    part,
    part === "loop" ? block : ({ ...block, ease: { kind: "linear" } } as Block),
  );
  const format = formatOf(project, sample);
  const closer = closerFor(block);
  const atRest = { time: rest(duration), opacity: 1, solid: true };

  const stillSteps: TileStep[] =
    still === undefined
      ? [
          ...steps.map((step) => ({
            time: at(step.at, duration),
            opacity: step.opacity,
            solid: true,
          })),
          atRest,
        ]
      : [
          { ...atRest, opacity: tile.ghost },
          { time: at(still, duration), opacity: 1, solid: false },
        ];

  return {
    playing: (elapsed) => [
      { time: clock(Math.max(0, elapsed) * S, block), opacity: 1, solid: false },
    ],
    still: stillSteps,
    draw(ctx, picture, drawn) {
      const { image } = picture;
      const { transform, dx, dy } = resting(picture);
      const mover = drawn === stillSteps && still === undefined ? even : sample;
      ctx.clearRect(0, 0, tile.width, tile.height);
      for (const { time, opacity, solid } of drawn) {
        const placed = placedClip(project, { ...mover, transform }, time);
        const alpha = opacity * (solid ? 1 : clipComposite(placed).opacity);
        if (alpha <= 0) continue;
        const moved = clipTransform(placed);
        const place = clipPlacement(FRAME, image, {
          ...moved,
          x: (moved.x / format.width) * tile.width * closer,
          y: (moved.y / format.height) * tile.height * closer,
        });
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(place.cx + dx, place.cy + dy);
        ctx.rotate((place.rotation * Math.PI) / 180);
        ctx.scale(place.flipX ? -1 : 1, place.flipY ? -1 : 1);
        ctx.drawImage(image, -place.width / 2, -place.height / 2, place.width, place.height);
        ctx.restore();
      }
    },
  };
}
