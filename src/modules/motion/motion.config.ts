import type { Micros } from "@/core";
import { KEY_PATHS, type EasePresetId, type MotionField } from "@/modules/project";

const S = 1_000_000;

/** The numbers and words of the motion module: the presets, the ranges of their options, the keys a part can meet, the Animation tab. */
export const motionConfig = {
  /** Where a clip comes from or goes to: its way out of the frame (x to the right, y down), and its name. */
  directions: {
    left: { x: -1, y: 0, label: "Left" },
    right: { x: 1, y: 0, label: "Right" },
    up: { x: 0, y: -1, label: "Top" },
    down: { x: 0, y: 1, label: "Bottom" },
    upLeft: { x: -1, y: -1, label: "Top left" },
    upRight: { x: 1, y: -1, label: "Top right" },
    downLeft: { x: -1, y: 1, label: "Bottom left" },
    downRight: { x: 1, y: 1, label: "Bottom right" },
  },
  /** The shared groups a clip's element must take for it to have motion. */
  needs: ["transform", "composite"],
  /** The one it must take besides, for a preset that moves it in space (turn, tilt, depth). */
  needsInSpace: "space",
  /** The options that are factors of a preset's own numbers. */
  factors: {
    distance: { min: 0.1, max: 1.5, step: 0.05 },
    amount: { min: 0.2, max: 3, step: 0.1 },
  },
  /** What those are in a new part. */
  defaults: { distance: 1, amount: 1 },
  /** What "Add to it" takes: size as a factor, turn in degrees; `first` is what switching one on gives. */
  add: {
    size: { min: 0, max: 3, step: 0.05, first: 0.6 },
    turn: { min: -360, max: 360, step: 5, first: -20 },
    /** `spread` is the Gaussian's sigma at 1, as a share of the clip's shorter side. `samples`: how finely a curve is read for how far it has got. */
    blur: { min: 0, max: 1, step: 0.05, first: 0.5, spread: 0.1, samples: 240 },
  },
  /** An Out's curve by its In's, where it isn't `otherwise`: what swings on arrival winds up to leave. */
  leaves: {
    otherwise: "in",
    linear: "linear",
    overshoot: "anticipate",
    spring: "anticipate",
    bounce: "anticipate",
  } satisfies Partial<Record<EasePresetId | "otherwise", EasePresetId>>,
  /**
   * How far each In starts, at a distance or amount of 1. x and y are shares of the frame, rotation
   * degrees. `shown` is the share of the way at which it is fully opaque. `still` is the moment its still
   * picture shows, as a share of its length, where steps toward the rest would read as no movement.
   */
  moves: {
    fade: { duration: (0.5 * S) as Micros, still: { in: 0.3, out: 0.8 } },
    /** A whole frame: whatever rests inside the frame is then all out of it. */
    slide: { duration: (0.6 * S) as Micros, direction: "left", x: 1, y: 1 },
    rise: { duration: (0.6 * S) as Micros, direction: "down", x: 0.086, y: 0.1375 },
    pop: { duration: (0.45 * S) as Micros, shown: 0.25, still: { in: 0.2, out: 0.86 } },
    spring: { duration: S as Micros, shown: 0.25, still: { in: 0.18, out: 0.5 } },
    /** How much larger than its size, as a share of it. */
    zoom: { duration: (0.5 * S) as Micros, grow: 1.5 },
    drop: { duration: (0.9 * S) as Micros, y: -1, still: { in: 0.3, out: 0.8 } },
    spin: {
      duration: (0.7 * S) as Micros,
      rotation: -180,
      shown: 1 / 3,
      still: { in: 0.17, out: 0.6 },
    },
  },
  /** One turn of each loop, and how far it goes at an amount of 1, in the units of `moves`. */
  loops: {
    pulse: { duration: S as Micros, grow: 0.09, still: { loop: 0.5 } },
    float: { duration: (2.4 * S) as Micros, y: -0.0275 },
    sway: { duration: (2 * S) as Micros, rotation: 7 },
    turn: { duration: (4 * S) as Micros, rotation: 360, still: { loop: 0.12 } },
    /** It goes from side to side `cycles` times while it rocks once. */
    shake: {
      duration: (0.35 * S) as Micros,
      x: 0.00625,
      cycles: 2,
      rotation: 2,
      still: { loop: 0.125 },
    },
    blink: { duration: S as Micros, opacity: 0.15, at: 0.5, still: { loop: 0.6 } },
  },
  /**
   * The 3D presets at an amount of 1, in degrees (turn above 0 brings the right edge closer, tilt above 0
   * takes the top one away) and, for depth, shares of the frame's height (above 0 is farther). For an In or
   * Out they are where it starts or ends.
   */
  turns: {
    flip: { duration: (0.7 * S) as Micros, turn: 100, shown: 0.2 },
    swing: { duration: S as Micros, turn: -75, shown: 0.25 },
    lean: { duration: (0.7 * S) as Micros, tilt: 80, depth: 0.3 },
    sway: { duration: (3 * S) as Micros, turn: 18 },
    /** Its faded steps would show it from the side, so its still picture is one moment. */
    turntable: { duration: (4 * S) as Micros, turn: 360, still: { loop: 0.125 } },
  },
  /** What redraws the clip instead of moving it, at an amount of 1. */
  effects: {
    /** `spread` as in `add.blur`. */
    blur: { duration: (0.6 * S) as Micros, spread: 0.08, still: { in: 0.5, out: 0.5 } },
    /** White over the clip, all of it at the far end. */
    flash: { duration: (0.5 * S) as Micros, shown: 0.2, still: { in: 0.5, out: 0.5 } },
    /** Once a turn, between these shares of it, the transition's Glitch at this intensity. */
    glitch: {
      duration: (1.4 * S) as Micros,
      from: 0.55,
      to: 0.8,
      intensity: 0.45,
      still: { loop: 0.675 },
    },
  },
  /** How a blur is drawn. */
  blur: {
    /** The room it needs around the clip, in sigmas. */
    room: 3,
    /** Under this sigma, in px, there is nothing to see. */
    least: 0.3,
    /** The most px a sigma has where it is drawn: a wider blur is drawn smaller, which it doesn't show, and is fast. */
    sigma: 6,
    /** Without a GPU: how many sigmas each px of the small copy that stands for it covers. */
    coarse: 2,
  },
  /** The transitions that work on one clip alone (`alone`), as ways to enter and leave. */
  transitions: {
    duration: (0.7 * S) as Micros,
    still: { in: 0.5, out: 0.5 },
    /** Their filter, by the category they have as transitions. */
    categories: { otherwise: "effect", basic: "mask" } as Partial<Record<string, string>>,
    /** The option that is the part's own curve here, and what they get for it. */
    curve: { ease: "linear" },
  },
  /** A sine wave as curves: from rest to its first top, from top to top, and from the last one to rest. */
  wave: {
    leave: { kind: "bezier", x1: 0.326, y1: 0.5121, x2: 0.638, y2: 1 },
    between: { kind: "bezier", x1: 0.3642, y1: 0, x2: 0.6358, y2: 1 },
    arrive: { kind: "bezier", x1: 0.362, y1: 0, x2: 0.674, y2: 0.4879 },
  },
  /** The fields whose keys move what a part moves. */
  keyPaths: [
    KEY_PATHS.x,
    KEY_PATHS.y,
    KEY_PATHS.scale,
    "transform.scaleX",
    "transform.scaleY",
    KEY_PATHS.rotation,
    "composite.opacity",
    KEY_PATHS.turn,
    KEY_PATHS.tilt,
    KEY_PATHS.depth,
  ],
  /** The keys card: how much of the clip's ends count as entering and leaving while no part says so. */
  keys: { ends: (0.5 * S) as Micros },
  /** Why a field keeps its keyframes when they are replaced. */
  kept: {
    repeats: "they repeat at other times too",
    curve: "a Bounce, Elastic, Spring or Steps curve goes on past that time",
  },
  /** Turning a part into keyframes. */
  convert: {
    /** Where the keys of each value go. */
    paths: {
      x: KEY_PATHS.x,
      y: KEY_PATHS.y,
      scale: KEY_PATHS.scale,
      rotation: KEY_PATHS.rotation,
      opacity: "composite.opacity",
      turn: KEY_PATHS.turn,
      tilt: KEY_PATHS.tilt,
      depth: KEY_PATHS.depth,
    } satisfies Record<MotionField, string>,
    /** The most the keys may be off, in output px, factors and degrees: less than is seen. */
    tolerance: {
      x: 0.15,
      y: 0.15,
      scale: 0.0005,
      rotation: 0.02,
      opacity: 0.002,
      turn: 0.02,
      tilt: 0.02,
      depth: 0.15,
    } satisfies Record<MotionField, number>,
    /** Two values this close are one. */
    level: 1e-9,
    /** How often a curve is compared with the movement: every `step`, at least and at most so many times. */
    samples: { step: 4_000 as Micros, least: 16, most: 256 },
    /** A piece this short isn't cut again. */
    least: 50 as Micros,
    /** How near its ends the speed of a piece is measured, as a share of it. */
    slope: 0.04,
    /** The groups whose keys grow and turn a clip. */
    turning: ["transform", "follow"],
    /** How finely a curve is looked through for where it reaches a limit, and how often each place is halved. */
    scan: 256,
    halvings: 40,
    /** The most keys one value gets. */
    most: 2000,
    hint: "Turns this animation into keyframes you can edit. It can't be turned back, only undone with Ctrl+Z.",
    /** Why it can't. "{value}" is the name of the field it is about. */
    reasons: {
      drawn: "A mask or an effect can't become keyframes.",
      joined: "A transition plays here instead, so there is nothing to turn into keyframes.",
      held: "A Freeze frame stands still, so there is nothing to turn into keyframes.",
      missing: "The addon this animation comes from isn't here.",
      size: "The size of its picture isn't known yet. Try again when the file has loaded.",
      field: "This clip can't have keyframes on all the values it moves.",
      range: "It takes {value} past the largest value a keyframe can have.",
      many: "It would take too many keyframes on {value}. Remove the ones it already has there, or make the clip shorter.",
      fast: "The keyframes on {value} change too fast to join them with it. Remove those, or play the clip less slowly.",
    },
  },
  /** The filters of the presets, by category. An addon's own category shows its id. */
  categories: { move: "Moves", mask: "Masks", effect: "Effects", space: "3D" },
  /** The parts in the order a clip goes through them. */
  story: ["in", "loop", "out"],
  /** The tab's id in the inspector. */
  tab: "motion",
  /** The control of an option that says where a clip comes from or goes to. */
  directionControl: "motion-direction",
  /** What the tab says of each part, and the one that can be made from it. */
  parts: {
    in: {
      title: "Enters",
      how: "enters",
      side: "Comes from",
      origin: "Grows from",
      wait: "Waits",
      keyed: "Entering",
      where: "at the start",
      takes: "How long it takes to enter",
      mirror: { to: "out", label: "Leave the same way" },
    },
    loop: {
      title: "Stays",
      how: "stays",
      side: "Goes to",
      origin: "Grows from",
      wait: "Waits",
      keyed: "Staying",
      where: "in it",
      mirror: undefined,
    },
    out: {
      title: "Leaves",
      how: "leaves",
      side: "Goes to",
      origin: "Shrinks to",
      wait: "Leaves early",
      keyed: "Leaving",
      where: "at the end",
      takes: "How long it takes to leave",
      mirror: { to: "in", label: "Enter the same way" },
    },
  },
  /** The sliders of Timing, in seconds. `most` is the longest that can be typed. */
  timing: {
    edge: { min: 0.1, max: 2.5, step: 0.05 },
    turn: { min: 0.1, max: 6, step: 0.05 },
    delay: { min: 0, max: 2, step: 0.05 },
    rest: { min: 0, max: 3, step: 0.1 },
    most: 60,
    /** The counts of turns to pick from. */
    times: [1, 2, 3, 5],
  },
  /** The curves the tab shows before all are asked for. */
  curves: ["linear", "ease", "snap", "overshoot", "bounce", "spring"] satisfies EasePresetId[],
  /** One after another: the gap's slider, in seconds, and the gap an order starts with. */
  stagger: { min: 0, max: 0.6, step: 0.01, most: 10, first: 0.12 },
  /** The orders of One after another, each with the places of four clips in its picture. */
  orders: {
    forward: { label: "Forward", places: [0, 1, 2, 3] },
    backward: { label: "Backward", places: [3, 2, 1, 0] },
    middle: { label: "From middle", places: [1, 0, 0, 1] },
    random: { label: "Random", places: [2, 0, 3, 1] },
  },
  /** Playing a part once after a change. */
  play: {
    /** Played before it starts, and after it ends. */
    lead: (0.15 * S) as Micros,
    after: (0.4 * S) as Micros,
    /** Whole turns of a Loop are played up to about this long, and at least one. */
    loop: (3 * S) as Micros,
  },
  /** The pictures of the tab. */
  tile: {
    /** What the tile's loop asks for; under 0 it is the still picture (the movement goes by the seconds played). */
    times: { loopSeconds: 1, hold: 0, still: -1 },
    /** The canvas, in px (16:9). */
    width: 192,
    height: 108,
    /** Share of the canvas the clip at rest is fitted in. */
    fill: 0.6,
    /** Seconds it rests before it plays again, and those an Out rests before it leaves. */
    hold: 0.7,
    lead: 0.25,
    /**
     * The tile is closer to the clip than the frame is: a movement shorter than `reach` of the frame is
     * drawn up to `most` times as far, so a small one is seen and a long one still leaves the tile.
     */
    closer: { most: 5, reach: 0.4 },
    /** The strips a turned picture is drawn in. */
    strips: 24,
    /** The faded steps of a still picture: how far through its movement (an Out mirrored) or its turn, and how opaque. */
    steps: {
      edge: [
        { at: 0.3, opacity: 0.25 },
        { at: 0.6, opacity: 0.45 },
      ],
      loop: [
        { at: 0.25, opacity: 0.35 },
        { at: 0.75, opacity: 0.35 },
      ],
    },
    /** How opaque the clip at rest is behind the one moment a preset names (`still`). */
    ghost: 0.25,
  },
  /** The small picture of the clip the tiles draw. */
  picture: {
    /** Its longest side, in px. */
    size: 192,
    /** How often to look again while a font or a sticker loads, and for how long, in ms. */
    poll: 60,
    /** The same once the limit has passed and there is a picture to go on with. */
    slowPoll: 1000,
    limit: 3000,
    /** What of a clip changes without another picture: how it moves, and where and when it is. */
    elsewhere: ["motion", "transform", "composite", "space", "start", "trackId"],
  },
  /** The marks over a clip on the timeline. */
  marks: {
    /** On a clip narrower than this, in px, there are none. */
    minWidth: 48,
    /** Where they start, in px from its top: under its name. */
    top: 17,
    /** The most still pictures in a part, and the least width of one, in px. */
    stills: { most: 3, width: 24 },
    /** A part's curve: its points, and the share of the height its rest is at, under what swings past. */
    curve: { samples: 24, rise: 0.7 },
    /**
     * A Loop's wave: its height and its place over the diamonds of the clip's keys, in px. Turns
     * narrower than `least` px are drawn as a band.
     */
    wave: { height: 8, bottom: 11, least: 5 },
    /** What a part that a transition replaces says. */
    joined: "A transition plays here instead",
  },
  /** The steps of the part on the canvas. */
  trail: {
    /** The longest side of their canvas, in px. */
    size: 960,
    /** How far each is from rest, as a share of the way to the dot, and how opaque. */
    steps: [
      { away: 0.9, opacity: 0.2 },
      { away: 0.6, opacity: 0.3 },
      { away: 0.3, opacity: 0.4 },
    ],
    /** The dot stays this far inside the frame, as a share of its shorter side. */
    margin: 0.06,
    /** A way shorter than this share of the frame's shorter side has no line. */
    least: 0.02,
    /** Which way round the arrow keys turn the dot. */
    turns: { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Partial<
      Record<string, number>
    >,
  },
} as const;
