# Changelog

All notable changes to Cloudy Clip are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

Leer en [español](CHANGELOG.es.md).

## [Unreleased]

### Added

- **Text animations: make the words move with one click.** A text clip's **Animation** tab has a new
  **Text animations** section. Press **Add** and pick a tile under **Start**, **End** or **Loop**. Each
  tile shows a sample word in your text's style, and plays when you point at it.
  - **To start and end:** Typewriter (with a cursor), Fade, Rise, Reveal, Slide, Pop, Drop, Spin, Zoom
    and Tracking.
  - **All along:** Wave, Pulse, Swing and Jitter.
  - Stack several on one text. They play together with **Enters**, **Stays**, **Leaves** and keyframes.
  - Choose what moves (**Letter**, **Word**, **Line** or **All**), which goes first, how much they
    overlap, the length, the wait and the curve. Changing the words doesn't change how long it takes.
  - With several text clips selected, change the animations they share at once.
  - Splitting a clip keeps the animation in place. Splitting a subtitle makes two lines, and each one
    plays the whole animation.
- Agents get `kinetic_list_presets`, `kinetic_add`, `kinetic_change` and `kinetic_remove`.
- Addons can add their own text animations.
- **Clips in 3D: turn, tilt and move them in depth.** The Video tab has a new **3D** section with
  **Turn**, **Tilt** and **Depth**, for videos, photos, text, stickers, solids and compositions. All
  three take keyframes.
  - Drag the new **turn handle** under the clip: sideways turns it, up and down tilts it, and
    **Shift** snaps to 15°. Moving, scaling and rotating work on a turned clip too.
  - New animations: **Flip**, **Swing** and **Lean** to enter and leave, **Sway 3D** and
    **Turntable** while the clip stays.
  - Typing in a text or drawing a mask shows the picture flat while you do it.
- **Animation: make a clip enter, leave or keep moving with one click.** The inspector's new
  **Animation** tab has three parts, **Enters**, **Stays** and **Leaves**. Each tile shows your own
  clip doing it.
  - **To enter and leave:** Fade, Slide, Rise, Pop, Spring, Zoom, Drop and Spin; the masks Wipe,
    Circle, Clock, Split and Blocks; and the effects Glitch, Pixelate, Ripple, Blur and Flash.
  - **While it stays:** Pulse, Float, Sway, Turn, Shake, Blink and Glitch.
  - Change the direction, strength, length, wait and curve, and mix Fade, Size, Turn or Blur into
    any entrance or exit. Drag the white line on the clip to change how long it takes, or the red
    dot on the picture to change where it comes from.
  - The clip on the timeline shows what it does, and trimming or splitting it keeps the animation in
    place: a cut never changes the picture.
  - **One after another** starts the selected clips one by one.
  - **Convert to keyframes** turns a move into keyframes that play the same, to edit by hand. Masks
    and effects can't be converted.
- Agents get `motion_list_presets`, `motion_set`, `motion_stagger` and `motion_convert`.
- Addons can add their own animations.
- **Gradients that move:** put keys on the fill of a text or a solid. A gradient changes into another,
  and a color turns into a gradient and back.
- **One Fill for text and solids,** with a **Color | Gradient** switch. A text's gradient shows its
  opacity, as a color does.
- **Spring** and **Steps** curves: shape them by dragging their knob on the graph or with their
  numbers. Transitions have them too, in **Ease**.
- **Save curve:** keep a curve of your own under a name and use it again. Right-click it to rename or
  delete it.
- **Smooth keys stay smooth** when you change a value in the inspector or on the canvas.
- Agents get `keyframe_set_side`, to give one side of a key a handle, a hold or a speed.
- Addons can add their own curves.
- **Curves with real values.** The graph shows the values on its left edge. **Alt + wheel** zooms
  them, a middle-button drag moves them, **Fit values** shows everything again, and a readout next to
  the pointer says where a drag is. Each row has its own color, and a pin keeps its curve on show
  next to others. Colors and shapes have a curve too.
- **A speed view** (**Value | Speed**): see how fast something moves, and drag a handle to set the
  speed at a key.
- **Handles on every curve that can have them.** Drag one, take one off, or switch them on and off
  with pictures or **H**, **Shift+H** and **Ctrl+Shift+H**. A value can now leave and come back
  between two equal keys.
- **Hold on either side of a key** (**Alt+H**, **Alt+Shift+H**), a corner to drag that says when the
  value jumps, and a new curve, **Jump**: it changes at once, then waits.
- **Work on the line itself:** pick it, drag it, press its name to choose another curve, or add a
  point with a double click or **+ Point**. On **Bounce** and **Elastic** this turns them into keys.
- **Alt+Up and Alt+Down** change the value of the selected keys (ten steps with Shift), and Delete
  has a button.
- Agents get `keyframe_to_points`, and can say when a hold jumps.
- **Settings → Storage:** choose where the cache and render files go (another disk keeps playback smooth), see what each kind takes and clear it. Settings opens from the start screen too.
- **Auto mask:** click anything in the frame (a person, an object) and a mask follows it. Add
  clicks to include or exclude parts, or draw a box, then Track: the object is followed on your
  computer by SAM 2.1, with no upload, and the mask keeps up through trims, speed changes and
  Reverse. Frames where the mask may be wrong (lost or unsure) are marked on the timeline and in
  the Mask tab; step through them, click to fix one, and only that stretch is tracked again.
  Refine (Consistency, Cleanup, Edge) changes the matte without tracking again. Quality is Faster
  or Better. The mask works with invert, feather, opacity and modes like any other, and exports as
  it looks in the preview. Convert to path turns it into an editable path mask with keys.
- An **Auto masks** section in Settings: where to run (Auto, GPU or CPU), the default quality, the
  space the tracked masks take on disk (with Clear) and the model licenses.
- Agents get `automask_add`, `automask_set_prompt`, `automask_set_options`, `automask_track`,
  `automask_cancel`, `automask_status`, `automask_look` and `automask_to_path`.
- **Keys on volume lines:** track and Master volume lines with keys are listed in the Keyframes
  panel when it shows all animated, where their points can be edited like any other keys.
- **Animate one mask point on its own:** right-click a point on the canvas to give it its own keys,
  without moving anything.
- **Easing on both sides of a key:** **Ease** (F9) slows down into and out of the selected keys,
  **Ease into key** (Shift+F9) only on the way in and **Ease out of key** (Ctrl+Shift+F9) only on the
  way out. All three are buttons in the Keyframes panel.
- Agents get `keyframe_ease_keys`.
- **Animate without leaving the Keyframes panel.** Every selected clip is listed, moving or not:
  **+ Add** on its name starts an animation.
- **Values edited in their rows:** drag a number sideways (Shift for bigger steps) or click and type
  it, pick a color or a choice, switch something on or off. A key is written at the playhead.
- **A popover for a key:** double-click it, or press Enter, and type its **Time**, **Value** and
  **Curve** numbers. With several keys selected it changes them together.
- **More to do with keys:** cut (Ctrl+X), duplicate at the playhead (Ctrl+D) or with Alt+drag, nudge
  a frame with Alt+Left and Alt+Right (ten with Shift), and jump between them with Shift+J and Shift+K.
- **Paste keys here:** right-click a row to paste keys onto another value of the same kind, such as
  one clip's opacity onto its rotation.
- **Before the first key** and **After the last key**, in a row's menu: **Hold**, **Loop**,
  **Ping-pong** or **Loop and add up**. The keys that repeat are drawn dotted.
- **Selected clips move together:** drag one and the others follow, in one undo step.
- **Left and Right step the playhead one frame** (ten with Shift), and the timeline keeps it in view.
- The magnifiers beside the timeline's zoom slider now zoom out and in.
- Agents get `timeline_move_clips`, `keyframe_duplicate` and `keyframe_change`, and `keyframe_paste`
  takes a `path` to paste onto another value.
- **A bar for paths on the timeline.** A clip that follows a path has a bar under it that shows when it
  leaves and when it arrives. Drag an end to make the trip longer or shorter, drag the middle to move it.
  The trip always lasts the whole bar.
- **Leaves and Arrives:** a clip leaves its path's start **At once** or **Soft**, and arrives with a
  **Stop**, **Soft**, **Overshoot** or **Bounce**.
- **Repeat a trip:** **Loop** or **Back and forth**, with 2 to 9 laps inside the same bar.
- **A Path button** on the timeline's toolbar: start from a line, arc, circle, wave or loop, draw your
  own path, or use one you have.
- **Work on a path in the picture:** drag a clip along its path to say where it is at that moment, and
  move, resize or turn the whole path with a box. White dots show the speed.
- **Several clips on one path:** **Add clips** in the inspector's new **Path** section, then click them.
  **Delay** sets how long after the one before each clip leaves.
- A yellow line shows what a dragged clip or path bar snaps to. Clips snap to path bars too.
- Agents get `path_trip`, `path_retime`, `path_mark`, `path_unmark` and `path_space`, and `path_create`
  can start from a shape.

### Changed

- Projects from before open with their text and solid fills converted. Keys that switched a fill
  between color and gradient are dropped. A project with a text or solid fill is saved as version 9,
  which older versions of Cloudy Clip can't open.
- A project with an animation is saved as version 10, which older versions of Cloudy Clip can't open.
- A project with a text animation is saved as version 11, which older versions of Cloudy Clip can't
  open.
- The tiles in **Transitions** also play when the keyboard is on them, and stay still when your
  system asks for reduced motion.
- The random patterns of the **Dissolve**, **Glitch**, **Shake** and **Light leak** transitions are dealt
  differently, so a project that has them shows other blocks, jumps and lights than before.
- Keyframes can take a clip's **Scale** down to 0 %. The slider and the canvas still stop at 1 %.
- On the fill of a text or a solid, a curve that overshoots now stops at the color of the next key.
- Escape cancels a drag on the timeline and puts everything back: a clip, its edge, the playhead, a
  marker, a transition's edge, and anything dragged in from the library.
- The app opens on a full-window start screen (new project, recent projects, open a file) instead of a
  dialog over an empty editor, with a quiet seal while it loads. Close it (or press Esc) to start in
  an empty editor.
- Adding a key between two others keeps the motion: the curve is cut in two instead of being
  copied to both halves. Bounce and Elastic can't be cut, so they still change.
- F9 now eases both sides of each selected key. Before, it only eased the way from it to the next key.
- New animations ease by themselves. Volume, pan, volume lines and speed start even. What is animated
  already doesn't change.
- Paths are no longer listed in the Media library: they are on the timeline, under their clips.
- Dragging a clip that follows a path moves it along the path. Hold Shift to move it beside the path, as
  a plain drag did before.
- A clip goes straight on past the end of an open path when its Progress goes over 100 %. Before, it
  stayed at the end.
- The Keyframes panel's **Motion path** switch is now called **Show movement**.
- The curve strip and the key menu work on the stretch between keys, drawn thicker: between
  neighboring selected keys, after a selected key on its own, or before the last key when it is the
  only one selected in its row. The menu's **Curve after this key** is now **Curve between keys**.
  When the last key is selected too, a key added after it goes on with the new curve, and so it does
  when the last key had the same curve as the one before it.
- Key diamonds show how the value arrives (left half) and leaves (right half): pointed when even,
  curved in when eased, square when it holds. Points on volume lines show it too.
- The Keyframes panel leaves room for a track when it first opens, and a click on its divider changes
  nothing.
- The Keyframes toolbar is in a new order and fits a 1440 px window: previous and next key sit around
  **Add key**, **Cut**, **Paste** and **Duplicate** join **Copy**, **Smooth** shows only in Curves and
  stays lit when it is on, and selecting all keys is now just Ctrl+A.
- **Add key** adds to the row of the selected keys.
- A click or drag on the ruler, and a click on an empty lane, land on whole frames. The Sound page
  stays free, for cuts finer than a frame.
- The Keyframes panel names each row in full ("Position X") and shows values as the inspector does.
- Animated path masks are much faster, and the whole shape is keyed as one "Shape" row.
- Dragging a volume point up or down no longer removes the points right next to it.
- A project that uses the new kinds of keys is saved as version 8, which older versions of
  Cloudy Clip can't open: an animated mask path, rotation keyed from now on, a key added in the
  middle of a strong curve or right next to a key of a long eased move, and the new curves and
  repeats agents can set.
- For agents, `keyframe_set` also takes a preset's id as `ease`, and the first key of a value added
  without `ease` (also with `keyframe_set_many`) now eases, except for volume, pan and speed.
- For agents, keys belong to an owner (a clip, an audio track, or a composition for its Master):
  `clipId` is now `ownerId` in every `keyframe_*` tool, and `keyframe_paste` takes `ownerIds`
  instead of `clipIds`. Errors about keys are now `animation.*`.
- For agents, `keyframe_set_after` is now `keyframe_set_loop`, which also repeats before the first
  key and can add up each repeat (`offset`). `keyframe_set_ease` takes spring, steps, free-form and
  value curves.
- For agents, `keyframe_write_span` takes `spans`, each `{ from, to, points: [{ at, value }] }`,
  and returns the ids of the keys it wrote.
- For agents, six `sound_*` tools are gone. `sound_set_line_key` → `keyframe_set`,
  `sound_move_line_keys` → `keyframe_move` (and `keyframe_set_values` for levels),
  `sound_remove_line_keys` → `keyframe_remove`, and `sound_write_pass`, `sound_write_passes` and
  `sound_write_clip_pass` → `keyframe_write_span`. The path is `mix.volumeDb` for a track,
  `master.volumeDb` for a Master and `sound.volumeDb` for a clip.
- For agents, the new `mask_animate_point` keys one mask point on its own.

### Fixed

- A text with an outline and a shadow shows its shadow on Linux too.
- Escape puts back the value of any slider in the inspector while you drag it.
- Dragging a clip's box in the preview while it plays no longer leaves the box behind the pointer.
- **Escape** in the middle of a color drag puts the color back and writes nothing.
- After you drag a number, **Ctrl+Z** and the other shortcuts work at once.
- Wipes, Dissolve, the circles and Split show the whole new picture. With videos and photos they drew
  only a part of it, on screen and in exports.
- Drawing a path works again: the picture didn't take the mouse.
- On a slowed clip, a new key no longer changes the one next to it. On a sped-up clip, a key set on the
  same frame as another updates it.
- A photo dropped on a track lands on that track, not on the top one.
- Ctrl+V pastes the keys you copied onto another clip, also after you click it. It said "Nothing has been
  copied".
- Selected keys stretch by dragging either end of their bracket, without holding Alt.
- Shortcuts like S and Space work after you move a slider.
- The timeline's zoom slider keeps the playhead in view instead of losing your place.
- A clip dropped where it doesn't fit says why, and names the clip in the way by its file.
- On Linux without a Documents or Videos folder set up, projects and exports go to a Cloudy Clip folder
  in your home. Before, nothing could be saved and Save As did nothing.
- A save that fails says why, once.
- A good video is less likely to be refused with "The video track cannot be decoded" when many files
  come in at once.
- On Linux, sound no longer crackles or cuts out in the preview: the editor took a position the
  webview reports a second early for drift and kept jumping back. Clips also stop on time at a
  cut, and short sounds and the last second of a file play whole. Exports were never affected.
- A script that drives the editor shows up as one collaborator, not one per run, so Pause, Disconnect
  and undo hold between its runs. The top bar shows at most five agents and
  fades out when there are more; click it for the full list. It no longer covers the page tabs.
- With the Sound page open, pasting keys with Ctrl+V no longer pastes them twice, as two undo
  steps, and Delete and Ctrl+C act once too.
- Copying the same keys from both halves of a split clip no longer pastes two keys on the same
  frame.
- A fader pass being recorded when you switch between mix A and B is dropped instead of being
  written into the other mix.
- Adding a point to an animated mask with eased keys no longer bends the shape between the keys, as
  long as the points around it move with the same timing, which is the usual case. If one of them has
  its own keys at other times or with another curve, the shape can still change a little there.
- An export no longer jumps to a volume line's last level, or goes silent, from the moment one of
  the clips in the mix ends. It happened only in some projects, depending on where the clip ended.
- A volume line recorded with the fader (Touch or Latch) or drawn by hand keeps its shape: a level
  held after a move is no longer written as one long slope. Slow volume changes come out right in an
  export too. Lines recorded before keep the shape they were saved with: record them again if needed.
- A sound whose pan moves keeps its place in an export. Before, it turned to mono while it crossed the
  center, and one that stayed on the right came out with left and right swapped.
- Very slow volume fades end at their own level in an export.
- A sudden volume or pan change stays sudden in repeats (at the turn of a loop, on the way back of a
  ping-pong) and on clips with another speed. It could turn into a fade of up to 0.1 s, in the preview
  and in exports, so those projects can export a little differently.
- The previous and next keyframe arrows now work, in the inspector and in the keyframe panel.
- A dragged or stretched key moves straight along its row instead of sliding diagonally.
- A failed action shows its message once, not twice.
- Clicking one of several selected keys selects only that key, so Delete no longer removes them all.
- Volume lines of tracks and the master are drawn through their points and stay inside their lane.
- A selected corner of a drawn mask or motion path can be dragged again. Ctrl+drag pulls a curve
  handle out of a corner.
- On the Sound page, the keyframe panel's toolbar no longer runs over the mixer.
- Ctrl+V pastes copied keys after you click the ruler to choose where, and in the keyframe panel it
  pastes whatever you copied last, keys or clips.
- Delete with a key selected removes only the key. If a mask was selected too, it was removed as
  well. Holding Delete removes one thing, not one after another.
- Delete no longer removes a mask, a key or a path's point that is hidden behind another page or a
  dialog.
- On the Tint page, Delete no longer deletes the clip and its sound, and S and F9 no longer change
  clips you can't see there.
- Agents that give `keyframe_set_ease` a wrong curve are told what is wrong with it.

## [0.2.0] - 2026-12-21

### Added

- **More transitions, 33 tiles in the Transitions tab (up from 7).** Basic adds Clock wipe, Circle
  open, Circle close, Split, Split vertical, Dip to white and Top to bottom; Motion adds Push in
  four directions, Slide left and Slide up; Camera adds Zoom in, Zoom out, Spin, Spin left and
  Shake; Light adds Blink, Light leak and Film burn; Blur adds Woosh up; Distort adds Pixelate,
  Luma fade and Ripple; Glitch adds RGB split. Where they apply, they take the shared options: ease,
  direction, intensity, softness and color. Zoom, spin, shake and push need the graphics card for
  their blur, and luma fade and ripple need it outright. Without one the live preview shows them
  plainer, once, with a notice, and an export stops with a message rather than writing the plainer
  look. Agents see every tile through `transition_list_presets`.
- **Follow path:** draw a path on the frame, freehand (one stroke, smoothed into a few points) or
  with the pen (click for corners, drag for curves), and any number of clips follow it. Progress
  (0–100 %, keyed for you from the clip's start to its end) moves a clip along the path at an even
  speed, so ease presets and loops shape its motion; Position becomes an offset from the path, so
  clips can travel side by side, and Orient along path turns a clip with the curve. Reshape the
  path on the canvas (drag points and handles, double-click to add a point, Delete to remove one)
  and every clip on it follows. Stopping or deleting a path leaves clips where they are.
- A **Paths** section in the Library lists the open composition's paths with how many clips follow
  each, and a **Follow path** section in the inspector picks a clip's path or draws a new one.
- A clip that follows a path shows the path's name on the timeline; click it to edit the path on
  the canvas, stop following it, or delete it.
- Agents have `path_create`, `path_update`, `path_remove`, `path_attach`, `path_detach` and
  `path_list`. Projects with paths are saved as version 5.
- **Pivot, stretch and flip in Transform**, the After Effects way. Each picture has a pivot
  (Pivot X/Y) that scale, stretch and rotation turn about; Position places the pivot. Stretch
  sets Width and Height on their own for squash and stretch, and a negative value flips that
  axis, so a turn can animate smoothly through zero. Flip Horizontal and Flip Vertical (in the
  Transform section and the clip menu) mirror the clip and every key of that value in one step.
  All of it can hold keys.
- On the canvas, side handles stretch one axis (dragging past the pivot flips it) and Alt+drag on the
  crosshair moves the pivot without moving the picture; corners and the rotate handle now work about the
  pivot.
- Agents get `transform_flip`, and `element_set_props` takes `scaleX`, `scaleY`, `pivotX` and
  `pivotY` under `transform`.
- **Subtitles:** mark text clips as subtitles, each with a style (Classic, Punchy, Intense, Whisper
  or your own) that sets its look and position. Change a style and every subtitle that followed it
  changes; a subtitle you changed by hand keeps its own values (shown with a diamond, with a
  Reset to style action).
- A **Subtitles** page lists every cue with editable words and times, adds, splits and merges cues,
  nudges times with the `[`, `]` and Alt+arrow keys, and shows the picture and sound under the
  timeline. Import and export `.srt` (and read `.vtt`).
- Agents get `subtitle_add_style`, `subtitle_update_style`, `subtitle_rename_style`,
  `subtitle_remove_style`, `subtitle_reorder_styles`, `subtitle_mark`, `subtitle_unmark`,
  `subtitle_reset_to_style`, `subtitle_add_cue`, `subtitle_split_cue`, `subtitle_merge_cues`,
  `subtitle_import` and `subtitle_to_srt`.

## [0.1.0] - 2026-11-17

### Added

**The Tint page (color grading)**

- A new Tint tab between Edit and Sound, with the viewer, scopes, the clips strip and the tools side by side.
- Grades as layers (Baby Seal) or as nodes (Leader Seal): two views of the same grade, switched with the seal switch. Layers can be grouped side by side, stacked or per channel, with wires and key joins in the node view.
- Tools: Basics, wheels (Primary, Log, Bars and Zones), curves, Color mix, Warper, Creative, the RGB mixer, and limits by color and brightness with shared keys.
- Camera color spaces, LUT files (.cube), looks and stills.
- Copy and paste grades, versions, shot groups and a whole-timeline grade.
- Match a shot to another, white balance, color charts and skin tones.
- Grade values take keyframes, so a grade can change over a shot.
- Scopes, bypass and before/after, and viewer tools.
- Grades draw on the GPU, the same in the preview, captures and the export.
- Agents can grade through new MCP tools.

**Volume lines and automation (Sound page)**

- A volume line over every audio clip, made from its volume keyframes: drag a point, double-click to add one, Delete to remove the selected one. It follows speed changes, ramps and splits.
- A volume line per track that stays put when clips move or split. It plays in the preview and is written into the export, also inside placed compositions.
- Draw volume: draw a track's or a clip's line with the pen. Strokes are smoothed to within 0.5 dB and only change the stretch you drew over.
- Fader automation with Read, Touch and Latch on every strip. A fader move while playing is recorded into the line as a trim; one playback is one undo step, loops don't stack and skipped stretches are left alone.
- Pointer tools on the transport: Select, Cut (a blade: click a clip to cut it there, Shift cuts every track), Fade, Draw volume and Scrub.

**Groups, audio formats and stems**

- Group tracks (for example "Dialogue" or "Music & FX") with their own strip, fader, mute and effects. Tracks are sent to a group from the Sends to picker, which can also make a new group. Mix A and B share the same groups; only their settings switch.
- A muted group is silent and no longer ducks other tracks.
- Sound-only exports in WAV, FLAC, AAC and Opus, at 44.1 or 48 kHz; WAV and FLAC in 16 or 24 bit, with dither at 16 bit.
- Stems: one file per group, plus "Other" and the full "Mix", from one FFmpeg run. They add up to the mix before Master.
- Master gets Pan, Mute, Read/Touch/Latch and its own volume line on the Sound timeline.

**Delivery**

- Delivery standards: Spotify, Apple Podcasts, EBU R128 and ATSC A/85 (with their sources), YouTube and TikTok (common practice, no official figure) and Custom.
- Analyze whole mix: integrated loudness, loudness range and true peak of exactly what gets exported, plus a list of problem spots that are also marked on the ruler. Clicking a problem moves the playhead there. It runs in the background, can be cancelled and shows when it's out of date.
- Match target: one undo step through Master's new Trim (−24 to +24 dB), adding a limiter if needed. Exports can match on their own copy without changing the project.
- Spectrum and stereo phase meters in the Loudness tab, and the target line in "Loudness over time".

**Quick tools**

- Find beats: beats found from the sound, shown as ticks on the timeline and used for snapping. Tempo changes are followed.
- Strip silence: removes quiet stretches after a preview of the cuts. On the Sound page it cuts sound only and leaves gaps; on the Edit page (clip menu) it cuts picture and sound and closes the gaps.
- Match level: brings the selected clips to the same loudness, measured as heard, keeping the shape of their volume keyframes.

**Other**

- The compressor shows its live gain reduction in the Channel tab.
- The limiter now holds true peaks (the peaks between samples) under its ceiling, in the preview and the export alike.
- Agents can do everything above through new MCP tools, including cancelling their own scans and reading stored measurements.

### Changed

- Exported volume envelopes (clip keyframes, fades, track lines) change smoothly sample by sample instead of in steps of up to 85 ms.
- The loudness meter reads true peaks the way FFmpeg's measurement does.
- Agent tools that wait on a long job answer within about 25 seconds and report progress; asking again joins the same job.
- Volume-line tools take a `target` (a track or `"master"`) instead of `trackId`.
- `project_get_state` returns a compact overview: every composition in one line, one composition in full (`compositionId`, else the open one), and media, bins, solids, grade groups, LUTs and stills only when asked for through `include`.
- Line and pass tools return the ids of the keys they wrote.

### Fixed

- FFmpeg jobs no longer keep running after the app quits, and their half-written files are removed. Leftovers from a crash are cleaned up at the next launch.
- The Sound page no longer grows wider than the window, so the mixer and the small preview are always visible.
- Video is drawn with the right brightness range for each kind of file. Some files had their blacks and whites stretched a second time, which crushed shadows and clipped highlights.
- Trimming or splitting a clip clamps its fades to the new length, and the trim tool returns the clip as stored.
- Every sound-only output has exactly the requested length.
- Beat finding keeps the full tempo when the kicks have alternating gaps.
- A moved keyframe stops at the clip's edge.
- `speed_reset` after a ramp restores a round original length.
- Fixes to many MCP tools found in a full test pass: clearer refusals for unknown packs, topics, jobs and colours, relink keeps a chosen name, `preview_capture_frame` leaves the agent's playhead alone, `junction_set` keeps the options given with a new preset, and hiding an audio track is refused.

## [0.0.1] - 2026-11-09

The parts of this release that belong to the Sound page.

### Added

- The Sound page: the audio-only timeline, a mixer with one strip per audio track and Master pinned at its edge, a small preview, and the Clip, Channel, Loudness and Deliver tabs.
- Track volume, pan, mute and solo; Mix A/B; Mono, Dim and the speaker volume.
- Loudness metering (BS.1770) and a loudness history graph.
- Effects on tracks and Master: EQ, compressor, gate, de-esser, limiter, ducking and noise reduction. The preview matches the export sample for sample. Presets, built-in and your own.
- Loop and audio scrub on the Sound page.
- Voice recording onto a track (Linux), saved as WAV next to the project. Record works without arming by making a new Voice track.
- Markers on the Sound page, in their own row under the ruler.

### Fixed

- The app no longer freezes when a video's player is muted while not on screen (a WebKitGTK crash).
