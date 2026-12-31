/**
 * Project module: the document (compositions, media, tracks, clips) and its selectors.
 * Other modules read it here and change it through their own commands.
 * @module project
 */
/** A new, empty document. */
export { createEmptyProject } from "./project.store";
/** Reading the document: clips, tracks, compositions and their formats. */
export {
  clipEnd,
  clipName,
  compositionClips,
  compositionContent,
  compositionMarkers,
  compositionOf,
  formatOf,
  formatOfTrack,
  followsFileTime,
  frameDuration,
  isMediaInUse,
  orderedTracks,
  placementsOf,
  requireComposition,
  trackClips,
} from "./project.selectors";
/** Frame times: frame `n`'s own, the nearest to a time, and stepping by whole frames. */
export { frameTime, nearestFrame, stepFrames } from "./logic/frames";
/** The blend modes, in menu order, the marker colors, in picker order, and their fixed hex values, and the ways a trip along a path repeats. */
export { BLEND_MODES, MARKER_COLORS, MARKER_HEX, PATH_REPEATS } from "./project.types";
/** Whether a composition holds another, at any depth. */
export { contains } from "./logic/compositions";
/** The composition open in the editor, and its format, for React. */
export { useOpenComposition, useOpenFormat } from "./project.view.hook";
/** Calls back each time the user opens another composition, for code outside React. */
export { followCompositionSwitch } from "./project.view.follow";
/**
 * Where a clip's picture sits in the frame: the one place that computes it. `plainTransform` is the
 * storable transform that puts it where motion with an origin does.
 */
export {
  IDENTITY_COMPOSITE,
  IDENTITY_TRANSFORM,
  clipPlacement,
  clipComposite,
  clipTransform,
  normalizeRotation,
  plainTransform,
  transformScale,
  turned,
} from "./project.geometry";
/**
 * Clips in space: the one place that says where a card that turns, tilts or moves in depth lands.
 * `spacePlace` is undefined for a flat clip; `through` takes a point one way or the other, `flatPoint` a
 * screen point to the clip's flat frame whether or not it is in space, `distanceAt` is how far from the
 * viewer it is, and `isInSpace` whether a clip is in space at any time.
 */
export {
  clipSpace,
  distanceAt,
  flatPoint,
  IDENTITY_SPACE,
  isInSpace,
  spacePlace,
  through,
  viewerDistance,
} from "./logic/space";
export type { ClipSpace, Matrix3, SpacePlace } from "./project.space.types";
/** A clip's shared values (transform, composite, follow, space), copied and filled in. */
export { sharedValues } from "./logic/shared";
/** Linked clips: a clip's partners. */
export { partnersOf, withPartners } from "./logic/links";
/** Junctions and layout: whether one plays (`junctionPlays`), overlaps, ripples and the junctions a layout leaves stale. */
export {
  allowedOverlap,
  applyMoves,
  findLayoutConflict,
  junctionBetween,
  junctionPlays,
  junctionsOfClip,
  orderedJunctions,
  rippleMoves,
  staleJunctions,
} from "./logic/junctions";
/**
 * Masks: where their space sits in the frame, their outlines and lines, their order and scaling, and
 * whether a track keys a path mask's whole shape (`isShapeTrack`).
 */
export {
  isShapeTrack,
  maskLine,
  maskOutline,
  maskPlacement,
  orderedMasks,
  scaleMasks,
} from "./logic/mask";
/** Track mattes: which video tracks are mattes (`matteTracks`) and the one a clip is cut by (`usableMatte`). */
export { matteTracks, usableMatte } from "./logic/matte";
/** Subtitle styles of a composition, in order (the first is its default). */
export { stylesOf } from "./logic/subtitles";
/** The allowed range of each mask number. */
export { AUTO_REFINE_DEFAULTS, MASK_RANGES } from "./project.types";
/** The document's types. */
export type {
  Clip,
  ClipFollow,
  AutoPrompt,
  AutoQuality,
  AutoRefine,
  ClipMask,
  ClipMatte,
  MaskId,
  MaskMapping,
  MaskMode,
  MaskShape,
  PointId,
  FollowLive,
  FollowShift,
  ClipMotion,
  EdgeBlock,
  EdgeChannel,
  FieldRanges,
  LoopBlock,
  LoopChannel,
  LoopPoint,
  MotionAbout,
  MotionAdd,
  MotionBlock,
  MotionField,
  MotionPart,
  MotionPlaying,
  MotionPose,
  MotionSpan,
  PlacedLive,
  MotionPath,
  PathId,
  PathPoint,
  PathRepeat,
  PathSample,
  PathWarp,
  PointPart,
  BezierSegment,
  Vec2,
  ClipMove,
  Junction,
  JunctionId,
  LayoutConflict,
  ClipFit,
  ClipId,
  ClipPlacement,
  BlendMode,
  Gradient,
  GradientStop,
  Paint,
  ClipComposite,
  ClipTransform,
  Composition,
  CompositionId,
  CompositionView,
  CompositionViewState,
  PictureSize,
  Marker,
  MarkerColor,
  MarkerId,
  MediaAsset,
  MediaId,
  MediaKind,
  ProjectApi,
  ProjectFormat,
  ProjectState,
  Bin,
  BinId,
  MediaInfo,
  MediaTag,
  Solid,
  SolidId,
  SubtitleStyle,
  SubtitleStyleId,
  ClipSubtitle,
  SharedGroupValues,
  ClipSound,
  ChannelJoin,
  ChannelSplit,
  ClipGrade,
  Correction,
  CorrectionValues,
  CurvePoints,
  GradeGroup,
  GradeGroupId,
  GradeLimit,
  GradeNode,
  GradeNodeId,
  GradePos,
  InputColorSpace,
  KeyJoin,
  LayerJoin,
  Lut,
  LutId,
  MixFamily,
  MixFamilyName,
  NodeRef,
  ParallelJoin,
  Still,
  StillId,
  StoredGradeVersion,
  Wheel,
  ZoneName,
  ZoneWheel,
  CompressorParams,
  CompressorEffect,
  DeesserEffect,
  DenoiseEffect,
  DenoiseNeed,
  DuckEffect,
  EqEffect,
  GateEffect,
  LimiterEffect,
  SoundEffect,
  SoundEffectBase,
  SoundEffectKind,
  CrossfadeLevels,
  BusId,
  CompositionMix,
  DeliverySettings,
  StandardId,
  MasterMix,
  MixBus,
  MixSnapshot,
  TrackMix,
  ClipSpeed,
  EasePart,
  EasePresetId,
  EqBand,
  KeyEase,
  KeyLoop,
  KeyReach,
  KeySegment,
  SharedMotion,
  KeyTrack,
  KeyValue,
  Keyframe,
  SpanPoint,
  Track,
  TrackId,
  TrackKind,
} from "./project.types";

/** A clip's speed, and the one place a timeline time becomes a time in its file. */
export {
  DEFAULT_SPEED,
  canChangeSpeed,
  elementTimeAt,
  filePlayed,
  sameSpeed,
  sourceSpan,
  sourceTimeAt,
  speedOf,
} from "./logic/speed";

/** The eight families of color mix and the six zones, in order. */
export { MIX_FAMILIES, ZONE_NAMES } from "./project.types";
/** A clip's grade: the defaults of a correction, the ranges of its values and of a limit's numbers, the size of the warper grid, reading, minimizing and who can have one. */
export {
  BUILTIN_LUT_PREFIX,
  DEFAULT_CORRECTION,
  GRADE_RANGES,
  LIMIT_RANGES,
  WARPER_POINTS,
  canGrade,
  correctionOf,
  gradeOf,
  minimizeGrade,
} from "./logic/grade";
/** The graph rules of a grade (refs, cycles, ranges), what each node reads, and the schema every command setting one is built from. */
export {
  gradeInputs,
  gradeKeys,
  renameGradeKeys,
  gradeReads,
  keyFromAbove,
  validateGrade,
} from "./logic/grade.validate";
export {
  correctionValuesSchema,
  gradeLimitSchema,
  gradeNodeSchema,
  gradeSchema,
  INPUT_SPACES,
  nodeRefSchema,
} from "./logic/grade.schema";

/** A clip's sound: defaults, reading it, and the levels preview and export share. */
export {
  DEFAULT_SOUND,
  PAN_SIDES,
  bandActive,
  dbToLinear,
  fadeLevel,
  formatDb,
  minimize,
  panSide,
  pitchShift,
  soundOf,
} from "./logic/sound";
/** The schema of each kind of effect, the bounds of their values, and the list of kinds. */
export {
  EFFECT_RANGES,
  SOUND_EFFECT_KINDS,
  compressorParamsSchema,
  effectSchemas,
  soundEffectSchema,
} from "./logic/effect.schema";
/** The schema of a `#rrggbb` colour: case-insensitive, stored lowercase. */
export { hexColor } from "./logic/color.schema";
/** The schemas of a gradient and of a paint (a color or a gradient). */
export { gradientSchema, paintSchema } from "./logic/paint.schema";
/** Two unlike paints as gradients of one shape, ready to blend. */
export { matchPaints } from "./logic/paint";
/**
 * The schemas of a key's ease, shared by every command that sets one, and of a whole track, which
 * says whether it can play (`keyTrackSchema`, what opening a file checks).
 */
export { keyEase, keyTrackSchema } from "./logic/keys.schema";
/** The schemas of sound values, shared by every command that sets them. */
export {
  TRIM_DB_MAX,
  TRIM_DB_MIN,
  VOLUME_DB_MAX,
  VOLUME_DB_MIN,
  eqBandSchema,
  eqSchema,
  panSchema,
  trimDbSchema,
  volumeDbSchema,
} from "./logic/sound.schema";

/** The mix of an audio track and of a composition: defaults, reading them, and the nested level. */
export {
  DEFAULT_COMPOSITION_MIX,
  DEFAULT_TRACK_MIX,
  compositionMixOf,
  minimizeCompositionMix,
  minimizeMaster,
  minimizeTrackMix,
  soundInPlacement,
  trackBus,
  trackMixOf,
} from "./logic/mix";

/** Noise reduction: which one a track's clips are heard through, and the files that need it. */
export { denoiseNeeds, heardDenoise } from "./logic/denoise";

/**
 * Key curves: the ease presets, the one a track's first key starts with (`firstEase`), how far
 * along an ease a segment is and its number there (`easeValue`), when it jumps in a segment (`jumpTimes`),
 * where one that waits jumps (`cornerOf`) and the same one with its jump elsewhere (`withCorner`), the
 * same ease played backwards (`mirrorEase`), its two halves when it is cut (`splitEase`), the curve of a
 * preset's id (`presetEase`) and what a curve's kind can do (`kindOf`, its entry in `EASE_KINDS`).
 */
export {
  cornerOf,
  EASE_PRESETS,
  easeProgress,
  easeValue,
  firstEase,
  jumpTimes,
  kindOf,
  mirrorEase,
  presetEase,
  splitEase,
  withCorner,
} from "./logic/ease";
/** Every kind of curve: its schema, its numbers with their ranges (`params`) and how it plays. */
export { EASE_KINDS } from "./logic/ease/kinds";
/** The numbers of curves, keys, ramps, sound sampling and paths, for who has to agree with them. */
export { projectConfig } from "./project.config";
/**
 * A key track's value at a time, the times its keys and jumps fall on in a stretch (loops
 * included), whether it stays the same from one key to the next (`isStill`), a clip with every
 * keyed value written in, the time between the keys whose value shows at a time (`timeInKeys`), and the
 * key and the progress on from it there (`keyProgress`).
 */
export {
  animatedClip,
  clipShownAt,
  isStill,
  keyMoments,
  keyProgress,
  timeInKeys,
  trackValue,
} from "./logic/animate";
/** Points thinned to those off a straight line: export envelopes, drawn strokes and fader passes. */
export { simplify } from "./logic/simplify";
/**
 * A number brought into a track's or a field's range as playing does: by whole turns of `wrap`, else
 * stopping at `min` or `max`.
 */
export { inRange } from "./logic/blend";
/** When a repeating track has its keys again, in a stretch, one time at a time. */
export { repeatTimes } from "./logic/loops";
/**
 * Fitting curves to keys after an edit that isn't one of the above: `reshape` keeps the size of a
 * tall curve whose keys change by another amount now, given what each curve went between before
 * (`segmentsOf` for a track's own).
 */
export { reshape, segmentsOf } from "./logic/reshape";
/** Where the two handles of a segment sit, in time and in the value's own units. */
export { segmentHandles } from "./logic/handles";
/** The other way round: the curve two handles make. */
export { easeOfHandles } from "./logic/handles";
/** What `segmentHandles` gives. */
export type { SegmentHandles } from "./logic/ease/ease.types";
/** Whether time never goes back on a curve with its handles at `x1` and `x2`: what a key accepts. */
export { goesForward } from "./logic/ease/cubic";
/**
 * Motion paths: a place on a path by distance (`pathPointAt`), its length, and the place nearest to a
 * point without jumping to another branch (`nearestPlace`).
 */
export { nearestPlace, pathLength, pathPointAt } from "./logic/path";
/**
 * Trips along a path: which lap a moment of the whole trip is in (`lapAt`), its place on the path
 * (`placeOf`) and the moment a lap is at a place (`progressAt`).
 */
export { lapAt, placeOf, progressAt } from "./logic/laps";
/** Speeding up, an even stretch and slowing down, as the parts of a `curve`. */
export { glideParts } from "./logic/glide";
/**
 * Bézier editing of a path's points, all in frame px: a segment at `t` (`segmentAt`) and how many
 * there are (`segmentCount`), moving a point or a handle (`movePart`), inserting a point at `t`
 * (`insertPoint`) and removing one (`removePoint`), scaling, turning and moving them all
 * (`warpPoints`), the nearest point on the curve (`nearestOnPath`) and the SVG `d` of the outline (`pathData`).
 */
export {
  insertPoint,
  movePart,
  nearestOnPath,
  pathData,
  removePoint,
  segmentAt,
  segmentCount,
  warpPoints,
} from "./logic/bezier";
/** Fits a freehand stroke into a few smooth points: least-squares cubic Béziers within a tolerance. */
export { fitStroke } from "./logic/fit";
/**
 * Clips following paths: where one is at a time, without its motion (`followedClip`), what its path adds (`followShift`), leaving a path in place (`bakeFollow`),
 * copying followed paths into another composition and scaling a path with its frame.
 */
export {
  bakeFollow,
  copyFollowedPaths,
  followedClip,
  followShift,
  NO_FOLLOW,
  scalePath,
} from "./logic/follow";
/**
 * A clip's motion (In, Out and Loop): when In and Out play (`motionSpans`), what it adds at a time
 * (`motionAt`), which parts play then (`motionPlaying`), whether a transition plays instead of In or Out (`isJoined`), the clip as its picture is placed, motion included (`placedClip`), and what each half of
 * a split keeps (`splitMotion`), what a freeze stands at (`heldMotion`) and what two clips made one keep (`joinMotion`). `MOTION_FIELDS` says what
 * each value is at rest and how two movements of it join.
 */
export { motionAt, MOTION_FIELDS, motionPlaying, placedClip } from "./logic/clip.motion";
export {
  heldMotion,
  isJoined,
  joinMotion,
  motionSpans,
  splitMotion,
} from "./logic/clip.motion.spans";
/** The schema of a clip's motion, shared by every command that sets it and by opening a file. */
export { clipMotionSchema } from "./logic/clip.motion.schema";
/** The parts of that schema for channels of other fields, and a curve that isn't a `value` one. */
export { edgeChannelSchema, loopChannelSchema, shapeEase } from "./logic/clip.motion.schema";
/** What an edge and a loop channel give at a moment. */
export { edgeValue, loopValue } from "./logic/clip.motion";
/** A curve between two keys made of keys instead (`withPoints`): Bounce and Elastic. */
export { withPoints } from "./logic/points";
/**
 * Editing key tracks: writing (`writeKey` cuts the curve it lands on, so the motion stays), adding a
 * key only where it changes nothing (`withKeyAt`), finding the key a write updates (`keyNear`, `inReach`), moving and removing keys, changing the value of keys that exist (`withValues`),
 * replacing a span with straight points while the rest plays as before, but for a repeat's laps (`writeSpan`), a number
 * track with its values and curves times a number (`scaleTrack`: flips, resizes), telling whether an ease bends (`bends`) and storing
 * a clip's tracks (`setAnimation`).
 */
export {
  moveTrackKeys,
  withoutKeys,
  withoutTracks,
  bends,
  scaleTrack,
  setAnimation,
  inReach,
  keyNear,
  withKeyAt,
  withValues,
  writeKey,
  writeSpan,
} from "./logic/keys";
/**
 * A clip's content time (where its keys sit) and timeline time, both ways, and its rate; the
 * content time at a timeline time brought into the clip (`keyTimeAt`) and how close two keys
 * merge on the timeline (`keyTolerance`; `animation`'s `reachAt` says it in their own time).
 */
export {
  clampToClip,
  clipHasKeys,
  contentTime,
  keyTimeAt,
  keyTolerance,
  rateAt,
  timeOfContent,
} from "./logic/content";
/** What tracks that move alike share: key times, curves and repeats. */
export { sharedMotion } from "./logic/motion";
/** The key paths code names itself, and whether a path is inside another. */
export { KEY_PATHS, isUnder } from "./logic/key.paths";
/**
 * A speed ramp: its track, the time a clip's content takes through it, and the stretches of a track from
 * each key and each jump of a hold on (`stretchesOf`).
 */
export { rampContentAt, rampOf, rampTimeAt, stretchesOf } from "./logic/ramp";

/** A whole document from a few parts, for tests. */
export { seedProject } from "./project.testing";
/** The parts `seedProject` takes. */
export type { ProjectSeed } from "./project.testing";

/** Module definition, loaded by the app shell. */
export { createProjectModule, projectModule } from "./project.module";
/** Handle for `require(projectRef)` / `useModule(projectRef)`. */
export { projectRef } from "./project.ref";
