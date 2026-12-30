import { describe, expect, it } from "vitest";
import { matchKeybinding } from "./shell.points";
import type { Keybinding, KeyPress } from "./shell.types";

const binding = (id: string, key: string, mod?: boolean, shift?: boolean): Keybinding => ({
  id,
  key,
  mod,
  shift,
  resolve: () => ({ command: id, input: {} }),
});

const bindings = [
  binding("undo", "z", true),
  binding("redo", "z", true, true),
  binding("split", "s"),
];

const press = (key: string, extra: Partial<KeyPress> = {}): KeyPress => ({
  key,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  ...extra,
});

describe("matchKeybinding", () => {
  it("matches key, mod and shift exactly", () => {
    expect(matchKeybinding(bindings, press("z", { ctrlKey: true }))?.id).toBe("undo");
    expect(matchKeybinding(bindings, press("z", { ctrlKey: true, shiftKey: true }))?.id).toBe(
      "redo",
    );
    expect(matchKeybinding(bindings, press("s", { ctrlKey: true }))).toBeUndefined();
  });

  it("tells F9 from F9 with modifiers", () => {
    const f9 = [
      { id: "plain", key: "f9" },
      { id: "shift", key: "f9", shift: true },
      { id: "both", key: "f9", mod: true, shift: true },
    ];
    expect(matchKeybinding(f9, press("F9"))?.id).toBe("plain");
    expect(matchKeybinding(f9, press("F9", { shiftKey: true }))?.id).toBe("shift");
    expect(matchKeybinding(f9, press("F9", { metaKey: true, shiftKey: true }))?.id).toBe("both");
    expect(matchKeybinding(f9, press("F9", { ctrlKey: true }))).toBeUndefined();
  });

  it("treats metaKey as mod", () => {
    expect(matchKeybinding(bindings, press("z", { metaKey: true }))?.id).toBe("undo");
  });

  it("is case-insensitive on key", () => {
    expect(matchKeybinding(bindings, press("S"))?.id).toBe("split");
  });

  it("knows a letter by its physical key when Alt makes another sign of it", () => {
    const hold = [{ key: "h", alt: true }];
    expect(matchKeybinding(hold, press("˙", { altKey: true, code: "KeyH" }))).toBe(hold[0]);
    expect(matchKeybinding(hold, press("h", { altKey: true, code: "KeyD" }))).toBe(hold[0]);
    expect(matchKeybinding(hold, press("d", { altKey: true, code: "KeyH" }))).toBeUndefined();
  });

  it("returns undefined when nothing matches", () => {
    expect(matchKeybinding(bindings, press("q"))).toBeUndefined();
  });
});
