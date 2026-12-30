import type { EasePresetId } from "@/modules/project";
import type { SideDrawings } from "./keyframe.graph.types";

/** The numbers and names the keyframe module's screen and tools work with: the panel, the graph, the thumbnails. */
export const keyframeConfig = {
  panel: {
    /** Width of the timeline's header column while the panel is open, in px. */
    headerWidth: 262,
    /** Width of a row's value, in px: "-1080.5 px" (10 characters of 6.6) and the box around it (4). */
    valueWidth: 72,
    /** Height of a property row and its band, in px. */
    rowHeight: 24,
    /** Height of an owner's summary row, in px. */
    groupHeight: 22,
    /** Height of the panel until the divider is dragged, in px, where the timeline has room. */
    height: 240,
    /** The same in Curves, in px: a curve needs more room than its rows. */
    curvesHeight: 320,
    /** Thickness of the line over the panel, in px (`border-t`). */
    borderHeight: 1,
    /** Least the panel is dragged down to, in px. */
    minHeight: 150,
    /** Room kept for the ruler and the timeline's toolbar when the divider is dragged up, in px. */
    keepAbove: 90,
    /** Height of the panel's toolbar, in px. */
    toolbarHeight: 30,
    /** Height of the preset strip under the panel, in px. */
    stripHeight: 46,
    /** Rows of keys the panel keeps room for, before the strip and, maximized, the ruler: more would cut the first lane. */
    leastRows: 2,
    /** Under this height of the panel, in px, the strip is short and shows no names. */
    compactBelow: 190,
    /** Height of the short strip, in px: a thumbnail and its border. */
    compactStripHeight: 28,
    /** Thickness of the line between two keys, in px. */
    segmentHeight: 2,
    /** Thickness of the line of a segment the strip would change, in px. */
    pickedSegmentHeight: 4,
    /** Room left around the clips when Fit zooms to them, in px. */
    fitMargin: 24,
    /** Width of a page of keys until the panel is measured, in px. */
    pageWidth: 1200,
    /** The narrowest a page of keys gets, in px, so a squeezed panel doesn't make a page of every step. */
    minPageWidth: 200,
    /** CSS variable the panel sets on itself: how far the timeline is scrolled, in px. */
    scrollVar: "--panel-scroll",
  },
  repeats: {
    /** Side of a repeated key's diamond before it is turned, in px: smaller than a key's. */
    size: 6,
    /** Repeated keys closer than this, in px, aren't drawn: only their side's dashed line. */
    minGap: 8,
  },
  cell: {
    /** How far a value is dragged for one step of it, in px. */
    pxPerStep: 1,
    /** How many steps each one counts for while Shift is held. */
    shiftSteps: 10,
    /** A field that names no step crosses its range in at least this many, by a round step of at most 1 as shown. */
    stepsAcross: 100,
    /** Decimals a dragged value keeps, so steps add up without the noise of floating point. */
    decimals: 6,
    /** The most decimals a number shows in a box to type in, and a small one in a row. */
    shownDecimals: 2,
    /** The most a number shows in a row, which is narrower, from `rowLarge` as shown (either sign) on. */
    rowDecimals: 1,
    rowLarge: 10,
    /** The color a color or paint picker opens on when the values it is for differ. */
    mixedColor: "#ffffff",
  },
  editor: {
    /** Width of the popover that edits keys, in px: room for a curve's four numbers side by side. */
    width: 232,
    /** Decimals a curve's number shows; the ones hidden stay until it is changed. */
    decimals: 2,
    /** The numbers a linear curve shows, to start one of your own from: they draw the same line. */
    straight: { kind: "bezier", x1: 0, y1: 0, x2: 1, y2: 1 },
  },
  graph: {
    /** Height of the buttons in the corner over the curves, in px. */
    barHeight: 28,
    /** Room under the curves for a key's lower half, in px. */
    bottom: 20,
    /**
     * Height of the graph the panel asks room for in Curves, in px: under the buttons and a handle's reach it
     * leaves 100 px, room for four values on the axis. In a lower timeline the graph is what is left.
     */
    leastHeight: 160,
    /** Half the side of a key's diamond on the graph, in px. */
    keyRadius: 5,
    /** Radius of a curve handle's knob, in px. */
    handleRadius: 5,
    /** How far past a grip a press still takes it, in px. */
    slack: { key: 3, handle: 7, line: 7 },
    /** How far a corner is pulled sideways, or up or down, before it goes that way, in px: more than a hand
     * drifts while it pulls the other way. */
    cornerDeadZone: 6,
    /** How much the knob under the pointer grows, in px. */
    hoverGrow: 2,
    /**
     * A handle that ends closer to its key than this is drawn this far from it, in px, so both can
     * be grabbed.
     */
    stub: 16,
    /** Radius of the dot of a handle that is off, in px. */
    offRadius: 3.5,
    /** Under this share of the segment a handle has no direction of its own; a speed is set at no less. */
    leastReach: 0.001,
    /** Share of a segment over which a speed that no handle gives is measured. */
    slopeStep: 0.001,
    /** Speeds closer than this share of the greater one are the same: a key's handles are in line. */
    speedSlack: 0.0001,
    /**
     * Two lengths of a segment this close are the same, in µs of the keys' time: moving both its keys
     * alike rounds each, up to 10 on a clip ten times as fast.
     */
    sameLength: 20,
    /** How far a key's drawing passes `keyRadius`, in px: about what `diamond.halves` reach. */
    keyOutline: 1,
    /** The labels: weight and size, and the token of the family. */
    font: "700 11px",
    fontFamily: "--font-mono",
    /** A curve is sampled at most once per this many px of width. */
    samplePx: 2,
    /** Grid lines are kept at least this far apart, in px. */
    gridMinPx: 48,
    /** Seconds the grid can step by. */
    gridSteps: [1, 2, 5, 10, 30, 60, 300, 600],
    /** Seconds the grid steps by when none of `gridSteps` is far enough apart. */
    gridCoarsest: 3600,
    /** Least distance between two values on the axis, in px. */
    tickMinPx: 30,
    /** Round steps of the axis, times a power of ten. */
    tickSteps: [1, 2, 5, 10],
    /**
     * The background of a value on the axis, in px: how far from the graph's edge, the room around
     * the text, its height.
     */
    tickLabel: { left: 3, pad: 3, height: 15 },
    /** How many places along an owner's span are sampled to find the range its curve covers. */
    rangeSamples: 64,
    /** And how many of each part between two keys that bends, so a short one's peak isn't missed. */
    segmentSamples: 16,
    /**
     * How far each way a clip's clock is timed for its pace, in µs. Its times are whole, so not too
     * short.
     */
    paceStep: 20_000,
    /** Two heights of one key closer than this, in px, are drawn as one diamond. */
    pairMinPx: 1,
    /** Dashes and gaps of the line that joins a key's two diamonds, in px. */
    pairDash: [3, 3],
    /**
     * A curve further than this from the graph is drawn here, in px: canvases lose their way with
     * huge numbers.
     */
    farthest: 4000,
    /** A curve whose values span less than this is flat: its range is widened (`flatSteps`). */
    flatRange: 1e-9,
    /** How many steps of its field a curve that never changes shows around its value. */
    flatSteps: 400,
    /** How many keys high a color or a shape that never changes shows, around its own: one step. */
    flatKeys: 1,
    /** How far past the curve, as a share of its range, handles can widen what is shown. */
    handleRoom: 0.5,
    /** Limits of the zoom of the values, in times: out to see around the curve, in to set a value finely. */
    zoom: { least: 0.2, most: 50 },
    /**
     * The name on the picked part, in px: its height, how far its top is over the line (under it, its
     * bottom), the nearest first, and the least of the part that must be in view. `places` are how far
     * along what is in view its middle can be, as shares of it, the best first.
     */
    tag: { height: 21, gaps: [32, 54, 76], minRoom: 96, places: [0.5, 0.35, 0.65, 0.2, 0.8, 0, 1] },
    /** Between the pointer and the readout, in px. */
    readoutGap: 16,
    /** Least room between the readout and the window's edge, in px. */
    readoutEdge: 4,
    /** A row's color, by order: the token of its mark and its curve (`curveColor`). Every theme has them. */
    colors: ["--primary", "--warning", "--online", "--foreground", "--accent-soft-foreground"],
    /** Widths of the lines drawn, in px: the grid, a handle's arm and what joins a key's two diamonds, the
     * outline of a knob and of a key, and a curve, the primary one stronger. */
    gridWidth: 1,
    handleWidth: 1,
    knobWidth: 1.5,
    keyWidth: 1.5,
    /** The red outline of a selected color key, wider: its fill stays its color. */
    pickedColorWidth: 2.5,
    curveWidth: 1.25,
    primaryWidth: 2,
    /** Width of the parts the strip would change, in px. */
    pickedWidth: 4,
    /** How opaque a curve that isn't the primary one is. */
    curveAlpha: 0.6,
  },
  tiles: {
    /** How many curves go in a row of a menu. */
    curveColumns: 6,
    /** The box of a side's picture, in px. */
    sideWidth: 100,
    sideHeight: 54,
    /** How much larger the key in it is than on a row. */
    keyScale: 1.3,
    /** Radii of a handle's knob and of the dot of one that is off, in px. */
    knobRadius: 5.5,
    dotRadius: 3,
    /** Widths of its lines, in px: the curve, a handle's arm and the outline of its knob. */
    curveWidth: 2,
    armWidth: 1.5,
    knobWidth: 2,
    /**
     * The picture of each switch on the left of a key. One without its own for the right is the
     * left one turned around.
     */
    drawings: {
      handles: {
        in: {
          on: {
            curve: "M4 48C30 48 46 17 80 17",
            key: { x: 80, y: 17 },
            arm: "M80 17H30",
            knob: { x: 26, y: 17 },
          },
          off: { curve: "M4 48L80 17", key: { x: 80, y: 17 }, dot: { x: 63, y: 24 } },
        },
      },
      hold: {
        in: { on: { curve: "M4 46H80V17", key: { x: 80, y: 17 } } },
        out: { on: { curve: "M20 46H92V17", key: { x: 20, y: 46 } } },
      },
    } satisfies SideDrawings as SideDrawings,
  },
  /** Room between a press on the graph and its menu, in px, so a key's handles stay in view. */
  menuGap: 14,
  /** What a field can do outside its keys: `label` in the row's menu, `says` on its repeat icon. */
  loops: [
    { id: "hold", label: "Hold" },
    { id: "loop", label: "Loop", says: "Loops" },
    { id: "pingpong", label: "Ping-pong", says: "Plays back and forth" },
    { id: "offset", label: "Loop and add up", says: "Loops and adds up" },
  ],
  /** Tooltips of the presets on the strip whose name doesn't say which end is slow. */
  presetHints: {
    in: "Ease in: starts slowly, ends at full speed",
    out: "Ease out: starts at full speed, ends slowly",
  } as Partial<Record<EasePresetId, string>>,
  diamond: {
    /** How far a handle may sit off the straight line and its side still count as straight. */
    straight: 0.001,
    /** Width of the outline, in the units of `halves`. */
    outline: 1.5,
    /** Corners sharper than this allows are cut flat, so two unlike halves grow no spike where they meet. */
    miterLimit: 2,
    /** Side of a key's diamond before it is turned, in px, and of the box `halves` are drawn in. */
    size: 10,
    /** Side of the smaller diamond of an owner's summary row, in px. */
    summarySize: 8,
    /** The summary diamond sits this far under its row's middle, in px: level with a key's. */
    summaryDrop: 1,
    /** The right half of each shape, top to bottom (the left half is the same, turned around). The
     * outline reaches half its width further out. */
    halves: {
      straight: "0,-6.2 L6.2,0 L0,6.2",
      eased: "0,-1.5 Q3,-1.5 5,-5.5 L5,5.5 Q3,1.5 0,1.5",
      hold: "0,-4.25 L4.25,-4.25 L4.25,4.25 L0,4.25",
    },
  },
  motionPath: {
    /** Points the path is drawn with. */
    samples: 120,
    /** Width of the path's line, in screen px. */
    lineWidth: 1.5,
    /** Its dashes and gaps, in screen px. */
    dash: "6 4",
  },
  thumb: {
    /** Samples of the ease a thumbnail's path is drawn from. */
    samples: 40,
    /** The thumbnail's box, in px. */
    width: 42,
    height: 24,
    /** Where the start value sits from the top, and how far the end value is above it, in px: the
     * rest is room for overshoot. */
    baseline: 22,
    rise: 18,
    /** The two control points of the Custom drawing (x, y, x, y), in the box: a lopsided S that is
     * none of the presets. */
    customControls: "4 6 26 26",
    /** Width of the drawings' line, in px. */
    lineWidth: 1.5,
    /** Dashes and gaps of the Custom drawing, in px. */
    customDash: "3 2",
  },
  stretch: {
    /** Smallest factor a stretch drag shows, so the keys never fold onto one point on screen. */
    least: 0.01,
  },
  tools: {
    /** The most values `keyframe_sample` gives at once, so an answer stays short enough to read. */
    maxSamples: 1000,
  },
} as const;
