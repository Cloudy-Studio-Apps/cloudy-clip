/** A field's course as a key track: the keys it had outside the part, and new ones where the part plays. */
import { createId, deepEqual, type Micros } from "@/core";
import type { Keyframe, KeyTrack } from "@/modules/project";
import type { Course, Piece } from "../motion.convert.types";
import { isLevel } from "./convert.fit";

const stands = ({ start, end, ease }: Piece) => ease === undefined && isLevel(start, end);

/** The pieces without the stops where nothing happens; those in `kept`, which had a key, stay. */
export function tidied(pieces: readonly Piece[], kept: ReadonlySet<Micros>): Piece[] {
  const joined: Piece[] = [];
  for (const piece of pieces) {
    const last = joined.at(-1);
    const goesOn =
      last &&
      stands(last) &&
      stands(piece) &&
      isLevel(last.end, piece.start) &&
      !kept.has(piece.from.key);
    if (goesOn) joined[joined.length - 1] = { ...last, to: piece.to, end: piece.end };
    else joined.push(piece);
  }
  return joined;
}

/** Without a still start or end where no key of the field is beyond it: the value holds there anyway. */
export function trimmed(
  pieces: readonly Piece[],
  { before, after }: { before: boolean; after: boolean },
): Piece[] {
  const kept = [...pieces];
  const [first, second] = kept;
  if (!before && first && second && stands(first) && isLevel(first.end, second.start)) kept.shift();
  const [beforeLast, last] = [kept.at(-2), kept.at(-1)];
  if (!after && beforeLast && last && stands(last) && isLevel(beforeLast.end, last.start))
    kept.pop();
  return kept;
}

/** Whole turns that bring a rotation to where the piece before it ended, so the keys go on turning. */
const turnsTo = (end: number, start: number, wrap: number) =>
  Math.round((end - start) / wrap) * wrap;

/**
 * The keys of the pieces. Where the value jumps from one to the next, the first waits (`hold`) or, when it moves,
 * ends 1 µs before. A key that was there keeps its id, and all of itself when nothing of it changes. `then` is the
 * value after the last piece, when that matters.
 */
export function keysOf(
  course: Course,
  pieces: readonly Piece[],
  old: KeyTrack | undefined,
  wrap: number | undefined,
  then?: number,
): Keyframe[] {
  const had = new Map(old?.keys.map((key) => [key.t, key]));
  const keys: Keyframe[] = [];
  const put = (t: Micros, value: number, ease?: Piece["ease"]) => {
    const was = had.get(t);
    const key = {
      id: was?.id ?? createId("key"),
      t,
      value: course.held(value),
      ...(ease && { ease }),
    };
    const same = was && deepEqual(was.value, key.value) && deepEqual(was.ease, ease);
    keys.push(same ? was : key);
  };
  /** The end of a piece, before a value that may be another. */
  const arrive = (piece: Piece, end: number, next: number) => {
    if (isLevel(end, next) || Math.abs(end - next) <= course.tolerance) return;
    const last = keys.at(-1)!;
    if (stands(piece)) keys[keys.length - 1] = { ...last, ease: { kind: "hold" } };
    else if (piece.to.key - 1 > last.t) put(piece.to.key - 1, end);
  };
  let before: { piece: Piece; end: number } | undefined;
  for (const piece of pieces) {
    const turns = before && wrap && !old ? turnsTo(before.end, piece.start, wrap) : 0;
    const fits = [piece.start, piece.end].every(
      (value) => course.held(value + turns) === value + turns,
    );
    const by = fits ? turns : 0;
    if (before) arrive(before.piece, before.end, piece.start + by);
    put(piece.from.key, piece.start + by, piece.ease);
    before = { piece, end: piece.end + by };
  }
  if (!before) return keys;
  const goesOn = then === undefined || (!old && course.same(then, before.end));
  const next = goesOn ? before.end : then;
  arrive(before.piece, before.end, next);
  put(before.piece.to.key, next, had.get(before.piece.to.key)?.ease);
  return keys;
}

/** The keys of one track that aren't in another just as they are. */
export function changedKeys(track: KeyTrack, other: KeyTrack | undefined): Keyframe[] {
  const there = new Map(other?.keys.map((key) => [key.id, key]));
  return track.keys.filter((key) => !deepEqual(there.get(key.id), key));
}
