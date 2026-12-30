/** How `startDrag` follows one press: its threshold and what to call as the pointer moves and lets go. */
export interface DragOptions {
  /** The press that starts it. */
  event: Pick<PointerEvent, "clientX" | "clientY">;
  /** Px before the press is a drag. Default `DRAG_PX`; 0 drags from the first move. */
  threshold?: number;
  /** Calls `onMove` at most once per animation frame; the last move is always delivered before `onEnd`. */
  perFrame?: true;
  /** The pointer moved, `dx` and `dy` px from where the press began. */
  onMove(dx: number, dy: number, event: PointerEvent): void;
  /** The release. `dragged` is false for a press that never passed the threshold. */
  onEnd(dragged: boolean, event: PointerEvent): void;
  /** Another key press that cancels as Escape does, and goes no further either. */
  cancelsOn?(event: KeyboardEvent): boolean;
  /** Escape, a key of `cancelsOn`, or the system took the pointer. */
  onCancel?(): void;
}
