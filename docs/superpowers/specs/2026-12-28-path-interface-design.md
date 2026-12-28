# The path interface

Status: the look and the behavior were approved on a clickable prototype (its fourth version). This
document says what the app does; the plan beside it says how.

## Why

A path works well today but its controls are in four places: the list under Media, the line on the
picture, Progress far down the Video tab and a small label on the clip. An editor who tried it could not
find where to edit it, and expected to see the trip on the timeline, next to what it moves.

**Goal:** everything about a path is where its clip is: on the timeline, on the picture and in the
inspector. **Success:** someone who never used a path can add one, make it slower and add a second clip to
it without being told how.

## What the person sees

1. **A bar under each clip that follows a path**, on the timeline. It starts when the clip leaves and ends
   when it arrives. It shows the path's name, the seconds and a small drawing of the trip. A thin line
   shows the time the clip waits.
   - Drag an end to change how long the trip takes. Drag the middle to move it. The marks inside keep their
     place in the trip.
   - A click selects the clip and its path. A right click offers Stop following and Delete path.
2. **The trip always lasts the whole bar.** Changing the speed never changes the length, and changing the
   length never leaves the clip standing at the end.
   - **Leaves:** At once, Soft. **Arrives:** Stop, Soft, Overshoot, Bounce. Between them the speed is even.
     A new trip is Soft and Soft.
3. **Drag the clip on the picture, along its path.** That puts a mark on the bar at the playhead: the clip
   passes there at that moment. Shift and drag moves the clip beside its path, as a plain drag does today.
4. **A Path button on the timeline's toolbar**, with a menu: Line, Arc, Circle, Wave, Loop; Draw it yourself;
   the paths you have, as small drawings; Stop following. The inspector has **Move along a path** for a clip
   without one, which opens the same menu.
5. **Move, resize and turn the whole path** with a box around it: eight handles and one to turn (Shift: 15°
   steps). Drag the line to move it. A double click on the line adds a point, Delete removes one. White dots
   on the line show the speed: far apart is fast. The ends say **start** and **end**.
6. **Repeat:** Once, Loop, Back and forth, with 2 to 9 laps inside the same bar and a line where each starts.
7. **Snapping.** Ends of bars, bars and clips snap to markers, the playhead, clips and other bars, with a
   yellow line.
8. **The Path section** of the inspector: Name; Who follows, with when each one leaves, a ✕ and **Add
   clips**; Delay; Lasts; Leaves; Arrives; Repeat; Turn with it; Stop following.
   - **Add clips:** click clips on the timeline or the picture, then Done. A second click takes one back, and
     Escape leaves everything as it was. Done is one undo step.
   - **Delay:** each clip leaves this long after the one before. Each path has its own, and a new path takes
     the last one used in the project. 0 is all together. Bars moved by hand stay until Delay changes again. A
     line says which clips have no room to leave that late.
9. **Paths leave the Media library.** The Keyframes panel's **Motion path** switch is called **Show
   movement**, and both lines look alike.

## How it works underneath

- **The trip is ordinary keys.** `follow.progress` keeps its track: a mark is a key, the bar is the span of
  the track. The Keyframes panel, copy and paste, and agents keep working on it. The bar has its own
  command to change when a trip starts and ends (`path.retime`): `keyframe.move` keeps keys inside their
  own clip, which would break the trip of a split clip.
- **Leaves and Arrives are ordinary curves** of the kind `curve`, made from a table: a parabola to speed up,
  a straight line, a parabola to slow down, and what comes after landing. The app reads the choice back by
  comparing the curve with the table's. A curve made by hand matches none, so no choice is lit, and it stays
  until a choice is clicked. All eight combinations were measured: each is a valid curve, ends exactly at the
  bar's end, and the longest stretch without movement is 3.4 % of the bar.
- **Progress is the whole trip**, 0 to 1. `follow.repeat` and `follow.laps` turn it into a place on the path.
  So the speed doesn't dip between laps, and Back and forth slows down only at its turns.
- **Past the end of an open path the clip goes straight on.** Today it stops there, which hides Overshoot.
- **New data:** `repeat` and `laps` on a clip's `follow`, `delay` on a path, `pathDelay` on the project (the
  last one used, missing until a delay is set).

## Decisions

- **A bar per clip, not a track per path.** Each follower has its own time, and a path's track would sit far
  from the clips. A path as its own track was looked at and refused.
- **The bar's row is added under the lane**, not inside it. Clips, transitions, automatic mask marks and
  recordings measure the lane and stay as they are.
- **Leaves and Arrives over a list of curves.** The presets use up the path early: Snap covers 95 % of it in
  43 % of the time, Overshoot in 33 %. That was the prototype's first problem.
- **The parts of a split clip are one follower.** They share one trip, so spacing, choices, marks and the bar
  change them together and the picture never jumps at the cut.
- **`transform` asks who moves a picture** (a point, `canvasMoves`), so it doesn't need to know about paths.

## Different from the prototype

- **A mark belongs to its own lap.** The prototype repeated it in every lap, which one track can't say.
- **Overshoot and Bounce are a share of the path** (3.4 % and 5.3 %), not a number of pixels. Reshaping a
  path then never has to rewrite the keys of the clips on it.
- **Clips being added show a ✓ and get their bars on Done**, not one by one. That makes it one undo step, and
  Escape exact.

## No legacy support

Nobody uses the app yet, so nothing is kept for older projects: no migration and no fallbacks.

## Left out

- A path that changes shape over time, and a line that draws itself in the picture. Both are in
  `docs/motion-graphics.md`.
- A path as its own track (see Decisions).
- Speed between two marks from the Path section: the Keyframes panel does it.
