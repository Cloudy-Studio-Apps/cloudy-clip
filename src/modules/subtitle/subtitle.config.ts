import type { Micros } from "@/core";

/** The numbers and defaults the subtitle module works with: a cue's times, names, the cue list. */
export const subtitleConfig = {
  cues: {
    /** The shortest a cue's times can make it from the cue list or the timing keys, in µs: 0.2 s. */
    shortest: 200_000 as Micros,
    /** How long a cue added with Add cue is, in µs: 2 s. */
    added: 2_000_000 as Micros,
    /** Words of a cue added with Add cue. */
    addedText: "New cue",
    /** Cues no further apart than this, in µs, are next to each other: rounding leaves 1. */
    touching: 1 as Micros,
  },
  names: {
    /** The most characters a style's name has, so it stays a name. */
    styleLength: 60,
    /** The most characters of the name of imported cues' tracks: a file's name can be very long. */
    trackLength: 50,
  },
  cueList: {
    /** Height of a row, in px: the list draws only the rows in view, so all are the same. */
    rowHeight: 64,
    /** Rows drawn past each end of the view, so a scroll shows no gap. */
    overscan: 6,
    /** Height of the list until it is measured, in px: taller than most, so the first paint is full. */
    unmeasuredHeight: 1200,
  },
  timeField: {
    /** How far a time is dragged to nudge it one frame, in px. */
    pxPerFrame: 4,
    /** How far a press travels before it is a drag and not a click, in px. */
    dragSlack: 3,
    /** Decimals of a length in seconds: hundredths, as a timecode shows. */
    lengthDecimals: 2,
  },
  context: {
    /** Width of the timeline's page until it is measured, in px: wider than most, so none is missed. */
    unmeasuredWidth: 2000,
    /** Half the height of the thinnest bar of the sound line, in px: silence still draws a line. */
    leastBar: 0.5,
  },
} as const;
