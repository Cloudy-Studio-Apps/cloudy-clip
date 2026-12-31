# Text animations: design

Stage 2 of `docs/motion-graphics.md`. Built on the branch `feat/text-motion`.

## Why

An editor making short videos wants text that comes alive in one click. A professional wants to open that click up and change what is inside. CapCut gives the first and hides the rest; After Effects gives the second and asks for the work. This gives both on the same data: **a ready-made animation is a filled-in full one.**

What the owner decided: think of what a video editor expects before what is easy to reuse; text animations are separate from the clip's In, Out and Loop, and stack; everything in them can be changed in the end; the work is on its own branch and merged when done.

## Goals

- Text animates by letter, word, line or whole, with several animations at once, together with the clip's In, Out, Loop, keyframes, masks and effects.
- One click gives a good result: easing, order and overlap are right before anything is touched.
- An agent can do all of it with tools, and every change is one undo step.
- Preview, captures and exports draw the same. A text without animations draws exactly as today.

**Not goals:** captions timed to speech (their own plan, on this system), text on a curve, counting numbers, styling single words by hand, letters in 3D, turning text animations into keyframes (a clip has no keys for a letter).

**It has failed if** a person needs to understand "range selectors" to make a title enter, if changing the words breaks the timing, or if letters jump when an animation ends.

## What other tools taught

| Seen                                                                          | Taken from it                                          |
| ----------------------------------------------------------------------------- | ------------------------------------------------------ |
| After Effects stacks animators, each with values and a range                  | A list of animations, each with What, Where, How, When |
| Motion sequences by character, word, line or all, with direction and spread   | "By", "Order", "Overlap"                               |
| Resolve's delay is per letter, so lines of different length drift apart       | The time is of the whole animation, not of each letter |
| Counting spaces as letters leaves pauses (Cinema 4D has an option against it) | Spaces are never counted                               |
| An é typed as two characters is one glyph                                     | A letter is what a reader sees as one (a grapheme)     |

The Adobe, Apple and Resolve manuals refused to load, so those rows come from search summaries. The last two come from Maxon's page on its Range Selector.

## Approaches

|               | How                                                                         | Trade-off                                                          |
| ------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| A             | "By letter" as an option of In, Out and Loop                                | Least code, but one In per clip: nothing stacks, and only movement |
| **B, chosen** | A list of animations on the text, from presets that open into full controls | A panel and commands of its own; does what editors expect          |
| C             | One clip per letter                                                         | The words can't be edited any more                                 |

## The data

`animations` is a value of the text element: a list in `clip.props`, empty by default. So copying, duplicating, saving and live edits work as for any value of a text. It is `hidden` in the generated panel and can't be keyed.

```ts
type TextUnit = "letter" | "word" | "line" | "all";
type TextOrder = "forward" | "backward" | "middle" | "edges" | "random";
type TextField = "x" | "y" | "scale" | "rotation" | "opacity" | "spread";

interface TextAnimationBase {
  id: string; // unique in its clip; the same on clips it was added to together
  preset: string; // what it was made from, for its name
  off?: true;
  by: TextUnit;
  order: TextOrder;
  overlap: number; // 0 one at a time … 1 all together
  duration: Micros; // start, end: the whole animation; loop: one turn
  delay: Micros; // start: waits; end: over this long before the clip ends; loop: any whole number
  pivot?: Vec2; // the point it grows and turns about, as shares of the piece from its center
}
interface TextEdgeAnimation extends TextAnimationBase {
  when: "start" | "end";
  channels: TextChannel[]; // { field, away, by? }, as EdgeChannel of `project`
  ease: KeyEase; // of each piece
  reveal?: true; // a piece shows only inside its line
  cursor?: true; // a typing cursor after the last piece that is in
  cut?: { before: Micros; after: Micros }; // what a split cut off, as `ClipMotion.cut`
}
interface TextLoopAnimation extends TextAnimationBase {
  when: "loop";
  channels: TextLoopChannel[]; // { field, points }, as LoopChannel of `project`
  rest?: Micros;
}
type TextAnimation = TextEdgeAnimation | TextLoopAnimation;
```

- `x`, `y` and `spread` are in font sizes, so an animation looks the same after the text or the composition is resized. `spread` is extra room between letters: a piece moves by its distance in letters from the line's aligned edge (its center when centered).
- `scale` and `opacity` multiply, the rest adds up. Movements of different units nest: the whole text, then its lines, words and letters, each about its own pivot. So a word that turns stays a word while its letters wave, and the order of the list matters only between two of one unit with different pivots. There is no reordering.
- With `reveal`, `y` is in heights of the line's band instead of font sizes, so 1 is just out of sight at any line height.
- The channels are stored in full. A text plays without the module its preset came from.
- An entry that doesn't pass the schema is ignored when drawing, never a crash.

## Timing

`m` is the number of places in the order: one per piece, but in `middle` and `edges` two pieces can share a place.

```text
piece = duration / (1 + (m − 1) · (1 − overlap))
step  = piece · (1 − overlap)
a piece at place r plays from delay + r · step, for `piece`
```

- The last piece ends exactly at `duration`, whatever the words. Changing the words changes how fast letters follow each other, never when the title is done.
- **End** plays the same order, moving away: the first piece leaves first.
- **Loop:** each place runs `(1 − overlap) · duration / m` behind the one before, so at 0 one wave spans the text. Turns wrap before time 0 too, so it is already moving when the clip starts.
- **A clip too short** for its longest start plus its longest end: all of them, waits included, shrink in proportion, as the clip's In and Out do. What a split cut off is room only for the animation it was cut from.
- **Before a start animation** a piece stands at its far values; **after an end animation** too.
- **A split** looks the same on every frame: each half keeps the animations that still play or wait in it, at the length they played, with `cut` for the time that is on the other half, waits included. A loop goes on where it was. Splitting a caption is different: it makes two lines, so each cue plays the whole animations. Merging two takes the starts and loops of the first and the ends of the second, as the clip's own motion does.
- **Random** is the same on every frame, export and split: it comes from the animation's id and the piece's place.
- **A transition** on the clip's edge doesn't replace a text animation: both play.

## Drawing

- A piece is laid out where the whole line puts it, measured from the line's start, so kerning is kept and nothing jumps when it comes to rest.
- When nothing moves by letter, neighbouring pieces at rest are drawn as one run with today's code.
- **A text with an animation by letter is drawn letter by letter for the whole clip**, also at rest. Fonts join some letters into one shape ("fi"), and switching between the two when an animation ends would show as a jump. The price is that such a text has no joined shapes.
- `reveal` hides what is outside the line only while that animation plays. At rest nothing is cut, neither a shadow nor another animation's wave.
- Per line: all shadows alone, then all outlines, then all fills, so a letter never covers its neighbour and a shadow never falls on one. Together they look as today's drawing does. A piece that is see-through and has an outline is drawn on a small canvas first, so the outline doesn't show through its fill.
- **The cursor** stands after the last piece that is in, or at the first one's place while none is. For a start it shows from the clip's start until shortly after the last letter; for an end, from when it begins. With two, only the first in the list shows.
- A gradient still spans the text box, and moves with the piece.
- The background box is as opaque as the most opaque piece, so it comes and goes with the words.
- Letters that join (Arabic and the like) can't be drawn apart: a word with them moves as one piece. In a right-to-left line, forward starts at the right.
- Where the webview has no `Intl.Segmenter`, letters are split by code point.
- The selection box, masks and snapping keep using the text at rest.

## What a person sees

The **Animation** tab of a text clip gets a section, **Text animations**, above the clip's own Enters, Stays and Leaves.

```text
TEXT ANIMATIONS                              [+ Add]
▾ Rise         By word · Start               ◉  🗑
    When      [Start | End | Loop]
    By        [Letter | Word | Line | All]
    Order     [Forward ▾]
    Overlap   ———●———        60 %
    Length    ——●————        0.9 s
    Waits     ●——————        0 s
    Feel      (curves)
▸ Wave         By letter · Loop              ◉  🗑
```

- **Add** opens tiles under Start, End and Loop. A tile draws a short sample word in the clip's own style, still until hovered or focused, and never moves with reduced motion.
- After a change, that animation plays once, as in the Animation tab today, unless the user is playing.
- With several text clips selected the list shows the animations all of them have, and a change writes to all.
- Sliders draw live and send one command on release; Escape puts them back.
- Empty: one line, "Make the words move by letter, word or line", and Add.

## Stages

Each is useful alone and gets its own plan.

**Stage 1: ready-made animations that stack.** The data, the timing, the drawing, the commands and tools, the section above, and these presets:

| Start and End | By           | What                                                                |
| ------------- | ------------ | ------------------------------------------------------------------- |
| Typewriter    | letter       | appears at once, with a cursor; at the end it deletes from the back |
| Fade          | letter       |                                                                     |
| Rise          | word         | comes up while it fades in                                          |
| Reveal        | word         | comes up from behind its line                                       |
| Slide         | letter       | from the left                                                       |
| Pop           | letter       | grows, with a small overshoot                                       |
| Drop          | letter       | falls and bounces                                                   |
| Spin          | letter       | turns and grows                                                     |
| Zoom          | word         | from large to its size                                              |
| Tracking      | all together | letters come from far apart to their place                          |

| Loop   | By     | What                                 |
| ------ | ------ | ------------------------------------ |
| Wave   | letter | up and down, one after another       |
| Pulse  | word   | grows and goes back                  |
| Swing  | letter | rocks                                |
| Jitter | letter | small nervous moves, in random order |

**Stage 2: full controls and chosen words.**

- **What:** every channel can be added, changed and removed in the panel. New fields: color, blur, outline width, skew. Blur needs a check first: WebKitGTK has no usable canvas blur, so it would be a blurred shadow drawn alone, or the GPU.
- **Where:** all the words, or chosen ones, picked by clicking words in the panel. They are kept by place and word; when the text changes, those that still match stay and the rest are dropped with a notice.
- **When:** also a moment: at a time in the clip, a piece goes to its values, holds, and comes back. This makes one word pop in the middle of a sentence.
- Marks on the timeline clip, with a length that can be dragged, as In and Out have. Scrambled letters (decode).

**Stage 3: your own.** Save a stack with a name and use it in any project; animations as part of a subtitle style, so all cues of a style move the same.

## Limits known now

- `CLAUDE.md` says v1 has no such scope yet: its module list and point list need the owner's yes at the end of stage 1.
- 3D is being built in another session and changes the same files (`text.draw.ts`, the engine, `element.types.ts`, the split). An animated text must count as a picture that changes (`constant` is false).
- Files with text animations get a new version, so an older app says the project is too new instead of losing them.
