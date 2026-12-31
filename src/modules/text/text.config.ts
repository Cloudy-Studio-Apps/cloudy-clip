/** The numbers and defaults the text module works with: a new text's look, the ranges of its values, the font picker. */
import { secondsToMicros } from "@/core";

export const textConfig = {
  /** What a text clip stores as its `kind`. */
  kind: "text",
  defaults: {
    /** Words of a new text clip. */
    words: "Text",
    /** The font of a new text, and the one drawn while another isn't loaded: bundled, so always there. */
    font: { family: "Inter", source: "bundled" },
    /** Size, as a share of the frame's short side. */
    sizeShare: 0.09,
    /** Bold. */
    weight: "700",
    /** Line height, in times the size. */
    lineHeight: 1.25,
    /** Color of the words: white reads over most video. */
    fill: "#ffffff",
    /** Color of the outline, background and shadow. */
    ink: "#000000",
    /** Opacity of the background and the shadow, 0–1: the picture still shows through. */
    veil: 0.6,
    /** Width of the outline, as a share of the text's size, so it grows with it; so do the next four. */
    outlineShare: 0.08,
    /** Padding of the background; also the room around words without one. */
    paddingShare: 0.25,
    /** Corner radius of the background. */
    radiusShare: 0.15,
    /** Blur of the shadow. */
    blurShare: 0.08,
    /** How far a blur is seen, in times its size: three sigmas, of half the size each. */
    blurReach: 1.5,
    /** How far the shadow falls from the words. */
    distanceShare: 0.03,
    /** Direction of the shadow, in degrees: straight down. */
    shadowAngle: 90,
  },
  /**
   * What each value may be (`min`, `max`, `step`) and what its slider covers (`ui`). The stored
   * ranges are wide; the sliders' are the useful part of them.
   */
  ranges: {
    /** 0–1, in steps of one percent. */
    opacity: { min: 0, max: 1, step: 0.01 },
    /** Size, in px. */
    size: { min: 1, max: 2000, ui: { min: 8, max: 400, step: 1 } },
    /** Space between letters, in px. */
    letterSpacing: { min: -200, max: 1000, ui: { min: -20, max: 100, step: 0.5 } },
    /** Line height, in times the size. */
    lineHeight: { min: 0.5, max: 4, ui: { min: 0.8, max: 2.5, step: 0.05 } },
    /** Width of the outline, in px. */
    outlineWidth: { min: 0, max: 200, ui: { max: 100, step: 0.5 } },
    /** Padding and corner radius of the background, in px. */
    box: { min: 0, max: 500, ui: { max: 300, step: 1 } },
    /** Blur and distance of the shadow, in px. */
    shadowReach: { min: 0, max: 500, ui: { max: 100, step: 0.5 } },
    /** Direction of the shadow, in degrees: a negative one can be typed or written. */
    shadowAngle: { min: -180, max: 360, ui: { min: 0, max: 360, step: 1 } },
  },
  animations: {
    /** The most a text can have. */
    most: 12,
    ranges: {
      /** What each value may be: `x`, `y` and `spread` in font sizes, `rotation` in degrees, the others factors. */
      fields: {
        x: { min: -20, max: 20 },
        y: { min: -20, max: 20 },
        scale: { min: 0, max: 10 },
        rotation: { min: -3600, max: 3600 },
        opacity: { min: 0, max: 1 },
        spread: { min: -2, max: 5 },
      },
      /** From one piece at a time to all together. */
      overlap: { min: 0, max: 1 },
      /** The point a piece turns about, in shares of the piece from its center. */
      pivot: { min: -2, max: 2 },
    },
    /** Scripts (Unicode names) whose letters join, so their words move whole. */
    joining: ["Arabic", "Syriac", "Mongolian", "Nko"],
    /** What is read from the right, so what follows it in the words is further left on the line. */
    rightToLeft: {
      /** Scripts (Unicode names) after which numbers follow the rules of Arabic ones. */
      arabic: ["Arabic", "Syriac", "Thaana"],
      others: ["Hebrew", "Nko", "Samaritan", "Mandaic"],
      /** Signs of no script that count as Arabic letters: the semicolon, the question mark and the tatweel. */
      arabicSigns: "\u061b\u061f\u0640",
      /** The right-to-left mark, which counts as any other letter read from the right. */
      otherSigns: "\u200f",
      /** Arabic digits with their decimal and thousands signs. */
      arabicDigits: "\u0660-\u0669\u066b\u066c",
      /** Signs that belong to the digits they touch, save after Arabic letters: # % ° ± ٪ ‰ ‱ ′ ″ ‴ and currencies. */
      besideDigits: "#%\u00b0\u00b1\u066a\u2030-\u2034\\p{Sc}",
      /** Signs that hold two groups of digits together: . , : / ⁄ and the Arabic comma; and + - − save after Arabic letters. */
      betweenDigits: ".,:/\u2044\u060c",
      betweenPlainDigits: "+\\-\u2212",
      /** The Arabic letter mark, not seen: put before words with a number drawn apart, so it goes as after such letters. */
      arabicMark: "\u061c",
    },
    /** The least height of the band a line's pieces show in while they are revealed, in sizes. */
    band: 1.25,
    /** The typing cursor: its width in sizes, how long it is on and off, and how long it stays after the last letter. */
    cursor: { width: 0.06, blink: secondsToMicros(0.53), after: secondsToMicros(1) },
    /** How many texts are kept cut in pieces: those on screen, with room for some being edited. */
    kept: 32,
    /** Moments of an animation looked at to tell how far it takes a piece. Quarters of a turn are among them. */
    reachSteps: 60,
    /** How far a band goes to each side of the text, in widths and heights of the canvas: past anything seen. */
    bandWide: 4,
    /** How many times larger the scratch canvas gets when it is too small, so a text that grows doesn't remake it. */
    scratchGrowth: 1.5,
    /** How far letters can be drawn past their width and line (a swash, a tail), in sizes. */
    overhang: 0.5,
  },
  fontPicker: {
    /** Height of the list of fonts, in px. */
    listHeight: 260,
    /** Height of a row, in px: the list draws only the rows in view, so all are the same. */
    rowHeight: 28,
    /** Rows drawn past each end of the view, so a scroll shows no gap. */
    overscan: 4,
    /** The face a row is written in: regular, which nearly every family has. */
    previewWeight: "400",
  },
} as const;
