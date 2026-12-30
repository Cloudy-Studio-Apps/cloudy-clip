import type { ComponentType, PointerEvent, ReactNode } from "react";

/** One choice of a `SegmentedControl`. */
export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Tooltip, e.g. what an aspect ratio is for. */
  hint?: string;
  /** Drawn before the label. */
  icon?: ComponentType<{ className?: string }>;
  /** Draws a divider before this choice, to set groups of choices apart. */
  divided?: boolean;
  /** Dimmed and not clickable, while the other choices work. */
  disabled?: boolean;
}

/** A color as hue (0–360), saturation and value (0–1). */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

/** Tells a change handler whether a gesture is over: drag steps are `done: false`, the release, a typed hex or a swatch pick are `done: true`. */
export interface ColorChangeInfo {
  done: boolean;
  /** The gesture was given up: the value is the one it started from. */
  dropped?: true;
}

/** One color of a `GradientField`: `at` and `opacity` are 0–1, `color` is `#rrggbb`. */
export interface GradientValueStop {
  at: number;
  color: string;
  opacity: number;
}

/** What a `GradientField` edits. */
export interface GradientValue {
  type: "linear" | "radial";
  angle: number;
  stops: GradientValueStop[];
}

/** What a `PaintField` edits: a `#rrggbb` color or a gradient. */
export type PaintValue = string | GradientValue;

/** A pointer position inside an element, each axis 0–1. */
export interface DragPosition {
  x: number;
  y: number;
}

/** One label/value row of an info list. */
export interface InfoRow {
  label: string;
  value: string;
}

/** Handlers to spread on the element that is dragged. */
export interface PointerDragHandlers {
  onPointerDown(event: PointerEvent<HTMLElement>): void;
  onPointerMove(event: PointerEvent<HTMLElement>): void;
  onPointerUp(event: PointerEvent<HTMLElement>): void;
  onPointerCancel(event: PointerEvent<HTMLElement>): void;
}

/** The browser's `EyeDropper`, which not every webview has. */
export interface EyeDropperLike {
  open(): Promise<{ sRGBHex: string }>;
}

/** A box on screen, in pixels from the window's top left. */
export interface PanelAnchor {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Where a menu was opened, in pixels from the window's top left. */
export interface MenuPoint {
  clientX: number;
  clientY: number;
}

/** One entry of a context menu. */
export interface MenuItem {
  label: string;
  /** Left out on an entry that opens `items`. */
  onSelect?(): void;
  disabled?: boolean;
  /** A small second line under the label: why an entry is off. */
  hint?: string;
  /** Its keyboard shortcut, to read. */
  shortcut?: string;
  /** Drawn before the label. */
  icon?: ComponentType<{ className?: string }>;
  /** Entries of one group sit together; a rule separates a group from the one before it. */
  group?: string;
  /** Makes it open a submenu. */
  items?: readonly MenuItem[];
  /** Shown in the destructive colour. */
  destructive?: boolean;
  /** Drawn in place of the entry, which `label` then only names. A press inside it doesn't close the menu. */
  content?: ReactNode;
}

/** What a rich tooltip says besides the name of the thing. */
export interface TipContent {
  /** One sentence on what it does. */
  text?: string;
  /** Its keyboard shortcut, as it reads ("Ctrl+C", "Up"). */
  keys?: string;
}

/** Draws one frame of a preview tile: `progress` 0..1 of a turn, `elapsed` seconds since it began to play. */
export type PreviewDraw = (
  ctx: CanvasRenderingContext2D,
  progress: number,
  elapsed: number,
) => void;

/** The times of a preview tile's loop. */
export interface PreviewTimes {
  /** Seconds one turn lasts. */
  loopSeconds: number;
  /** Share of the turn held at the start and at the end, so each picture is seen before it changes. */
  hold: number;
  /** Progress of the still frame. */
  still: number;
}
