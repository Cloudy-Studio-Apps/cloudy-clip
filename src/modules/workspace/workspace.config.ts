/** The numbers and names of the project file, saving, and the start screen. */
export const workspaceConfig = {
  file: {
    /** What a project file says it is. */
    format: "cloudy-clip-project",
    /** What project files end in (mirrors `EXTENSION` in Rust). */
    extension: "cclip",
    /** What a new project is called until it's renamed. */
    defaultName: "Untitled",
    /** The folder in Documents new projects are saved in. */
    folder: "Cloudy Clip",
  },
  versions: {
    /** Bump when the document changes shape, and teach `decodeProject` to upgrade the older one. */
    current: 11,
    /** What a project with motion but no text animations is saved as. */
    motion: 10,
    /** What a project with a fill of its own but no motion is saved as. */
    fills: 9,
    /** What a project with the newer keys but no fill of its own is saved as, so an older app still opens it. */
    curves: 8,
    /** What a project with subtitles but none of the newer keys is saved as. */
    subtitles: 7,
    /** What a project with masks but no subtitles is saved as. */
    masks: 6,
    /** What a project with motion paths but no masks is saved as. */
    paths: 5,
    /** What a project with grades but no motion paths is saved as. */
    graded: 4,
    /** What a project with keys but no grades is saved as. */
    animated: 3,
    /** What a project without keys or grades is saved as. */
    unanimated: 2,
  },
  fills: {
    /**
     * The default gradient of files up to version 8, which left out what equals it. It must never
     * change: old projects would open with other colors.
     */
    oldGradient: {
      type: "linear",
      angle: 0,
      stops: [
        { at: 0, color: "#f2a385", opacity: 1 },
        { at: 1, color: "#8cc4f0", opacity: 1 },
      ],
    },
    /** What a library solid whose fill can't be drawn opens with. */
    brokenSolid: "#000000",
  },
  autosave: {
    /** Quiet time after a change before it's written, in ms. */
    debounce: 2000,
    /** The longest a change waits while edits keep coming, in ms. */
    maxWait: 30_000,
  },
  thumbnail: {
    /** Where it is taken from, at most, in µs: past any fade in. */
    time: 1_000_000,
    /** A shorter project's is taken this part of the way in: one in this many. */
    share: 10,
    /** Its width, in px. */
    width: 240,
  },
  recent: {
    /** Projects the start screen's first column lists. */
    shown: 6,
    /** Projects File > Open recent lists. */
    inMenu: 10,
  },
  start: {
    /** The longest the launch waits for the recent files to be checked, in ms. */
    wait: 300,
  },
  description: {
    /** The longest a project's description is, in characters. */
    max: 2000,
  },
  shape: {
    /** The longer side of a new project's format outline, in px. */
    size: 14,
  },
} as const;
