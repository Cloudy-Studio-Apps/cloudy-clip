/** What a clip's values have to be for its keys to play what a part of its motion does. */
import {
  animatedClip,
  clipComposite,
  clipSpace,
  clipTransform,
  formatOf,
  motionAt,
  MOTION_FIELDS,
  motionSpans,
  placedClip,
  plainTransform,
  type Clip,
  type ClipMotion,
  type MotionField,
  type MotionPart,
  type ProjectState,
} from "@/modules/project";
import type { Goal, MotionValues, PictureNow } from "../motion.convert.types";

/** The motion with only this part moving anything, playing when it did. */
function aloneOf(motion: ClipMotion, part: MotionPart): ClipMotion {
  if (part === "loop") return { loop: motion.loop };
  const other = part === "in" ? "out" : "in";
  const beside = motion[other];
  return {
    [part]: motion[part],
    ...(beside && { [other]: { ...beside, channels: [], origin: undefined } }),
    cut: motion.cut,
  };
}

/** A clip's values by its keys and with the part; `picture` is asked for only when the part grows from a point. */
export function goalOf(
  state: ProjectState,
  clip: Clip & { motion: ClipMotion },
  part: MotionPart,
  picture: (at: Clip) => PictureNow,
): Goal {
  const alone = aloneOf(clip.motion, part);
  const spans = motionSpans(clip);
  const format = formatOf(state, clip);
  const plays = {
    in: (t: number) => t < spans.in!.to,
    out: (t: number) => t >= spans.out!.from,
    loop: () => true,
  }[part];
  return (time) => {
    const at = animatedClip(clip, time);
    const { x, y, scale, rotation } = clipTransform(at);
    const own: MotionValues = {
      x,
      y,
      scale,
      rotation,
      opacity: clipComposite(at).opacity,
      ...clipSpace(at),
    };
    const pose = plays(time - clip.start) ? motionAt(state, clip, time, alone) : undefined;
    if (!pose) return { own, moved: own };
    const moved = { ...own };
    for (const field of Object.keys(own) as MotionField[]) {
      moved[field] = MOTION_FIELDS[field].join(own[field], pose[field]);
    }
    if (pose.about) {
      // Keys grow it about its pivot, so the place makes up for the other point.
      const placed = clipTransform(placedClip(state, clip, time));
      const { source, fit } = picture(at);
      const plain = plainTransform(format, source, placed, fit);
      moved.x += plain.x - placed.x;
      moved.y += plain.y - placed.y;
      moved.scale *= pose.about.scale;
      moved.rotation += pose.about.rotation;
    }
    return { own, moved };
  };
}
