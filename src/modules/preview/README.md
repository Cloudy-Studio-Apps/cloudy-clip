# preview

Playback and the preview: the playhead, the engine that draws the timeline at the playhead, the
viewer (zoom and pan around the frame) and the preview panel with its transport bar.

- **Tier:** core
- **Requires:** `project`, `element` (how each kind of clip is drawn), `junction` (how the two
  clips of a junction are mixed), `media`, `fonts`
- **Speed:** an element plays at its clip's rate (`syncSlot` sets it each time, since loading a file resets it, and a released slot goes back to 1), and drift limits scale with the rate. A ramped clip plays at `rateAt(clip, time)` (`project`), set only when it moved by more than 0.01, its element is placed by `sourceTimeAt`, drift limits follow that rate, and a speed drag (`previewProps`) doesn't reach it. A clip without pitch correction gets the shift through the pitch worklet (`createSoundAtSpeed`), following the rate in 0.01 steps (each rate keeps its own sound object). A reversed clip plays `reversedUrl`; until that copy is ready the clip is left out of the frame and `whenReversed` asks for a redraw. `elementUrl` (`engine.audio.ts`) picks the file: a clip on an audio track heard through noise reduction (`project`'s `heardDenoise`: the top-level track's, else the master's; inside a placement, the outer track's, carried in `Nesting.denoise`; a clip about to start finds its top-level track from the first segment of its path) plays `denoisedUrl`, its rendered file (a reversed clip its reversed copy), and until that's ready what it would play without, so it never goes quiet. The engine never starts a rendering: `sound` does. A held frame stays paused.
- **Keys, paths and motion:** `resolveFrame` puts `placedClip(project, clip, time, live)` (`project`: its keys, its live values, a follower moved onto its path, then what its motion adds) in each active clip, inside placements too, and the same at `clip.start` in each upcoming one, so the engine draws keyed and moving values with no other change. The live values (`previewProps`: `transform`, `follow`, `composite`, `motion`) go in there once, and only for clips of the open composition. A clip its motion hides (before In starts, after Out ends) stays in the frame at opacity 0, so its element is placed and decoded and it shows on time; the engine paints nothing for a clip at opacity 0. A placement's inner frame is still found from the saved clip.
- **Disabled clips** are left out of `resolveFrame`; a junction beside one isn't active.
- **Contributes:** panel `preview.panel` (main); overlay `preview.fieldGuide` (`previewOverlays`: the field guide and corner marks, DOM only, so never in a capture or export); keybindings `preview.toggle-play` (Space),
  `preview.seek-start` (Home). Playback pauses when another page covers the editor
- **Points it owns:** `previewOverlays` (`preview.points.ts`): layers drawn over the frame, sized
  and moved with it, positioned in % of the frame (`transform` contributes its selection box). Each overlay's
  wrapper ignores the pointer (`pointer-events-none`); an overlay turns it back on for the parts
  that take input, so overlays stacked later never block the ones below.
  `clipMixes` (keyed by `id`): what redraws a clip's picture at a time (`motion`'s masks and effects), `at(clip,
time, project)` giving a `ClipMixFrame` or nothing; asked for every clip at every frame.
  `pictureFilters` and `frameFilters` (`preview.points.ts`, keyed by `id`): GPU passes a feature
  contributes (`tint`'s grades). A `PictureFilter` (`{ id, order, applies(clip, project, options?),
ready?(clip, project), passes(info) }`) changes a clip's own picture before it lands, so a grade
  scales, blends and fades with it: a video frame after its levels pass, a cached image, a
  placement's canvas. Clips that draw themselves (text, solids, stickers) are not filtered. A
  `FrameFilter` (the same, over a `Composition`) changes a composition's composed frame: the top
  level after every track is drawn, and inside each placement before the placement's own picture
  filters. `info` (`FilterInfo`): the clip as drawn (keyed values now; a filter merges its own live
  values), the project, the `path`, the `size` the passes run at, the composition's `time` and
  `target` (`"preview"`, `"capture"`, `"export"`); a frame filter gets `composition` instead of
  `clip` and `path` `""` at the top; both are asked `applies` with the capture's options. Filters run in `order`; each one's input -1 is the picture so
  far and n its own pass n (`logic/chain.ts` `chainPasses` renumbers them; exported, so a filter can run several grades in a row), and a picture's levels
  and every filter run in one `run`, one upload. `ready` false holds the frame like an undecoded
  video (`logic/readiness.ts` `filtersReady`: every applying filter is asked). **Errors:** a filter
  whose `passes` throws, or whose passes the GPU fails on (or no WebGL2): in the live preview the
  picture draws without it (the levels pass alone is tried again) and the user is told once per
  kernel per filter id (`preview.filters.ts`); in a capture or an export the frame rejects with
  that message, so `captureAt` and the export fail and say why (an export never silently drops a
  grade). The module sorts the contributions by `order` only when they change, and redraws then.
  `maskSources` (`preview.points.ts`, keyed by the shape `kind`; `automask` gives `"auto"`'s): where
  a mask kind's picture comes from when it's a file made elsewhere. A `MaskSource` (`{ kind,
url(clip, mask, { reversed }), prepare(clip, mask, { reversed }, onProgress) }`) gives the
  `MatteUrl` (`{ url, from, to, still }`: luma 16..235 is alpha, covering the clip's picture, a
  video's first frame at source `from`) to draw now or null (the mask is off), asked at every
  frame and never waiting; `prepare` resolves once the matte the mask wants exists, making it if
  needed (export waits on it). Engines read it through `EngineOptions.maskSource(kind)`.
- **API** (`PreviewApi`, per kernel): `playback` (the user's clock), `clockFor(actor)` / `dropClock` (each collaborator has a `logic/virtual.clock.ts` playhead: wall-clock time read on demand, no frames, nothing drawn; commands use `clockFor(ctx.actor)` so an agent never moves the user), `attachCanvas` (canvases stack: the kernel's one engine is made on the first canvas and draws on the newest attached only, through `PreviewEngine.setCanvas`; when that one detaches, the one under it is drawn on again, so the Sound page's small stage and the editor's never draw at once. The engine, its media elements and its sound graph stay across the switch, so playback has no gap and the loudness keeps counting; the engine goes only when no canvas is left), `redraw`, `scrub(time)` / `isScrubbing()` / `onScrubbingChange(listener)` / `holdScrub()` (silences scrub until released, cutting a slice under way; `sound` holds it while a take records) (audio scrub, `preview.scrub.ts`: a slice plays 80 ms of sound from `time` through the same graph as playback, so it is mixed, metered and sounds like playback, pitch, speed and reverse included; `PreviewEngine.playSlice` seeks every element exactly there while paused, then plays it, and never reaches the loudness reading (the tap stays off inside `playSlice`, no on/off toggle); a slice that throws is logged; calls during a slice wait and only the latest plays next, so a fast drag never piles slices up; while a slice plays, redraws go on from where it has got to, and the last slice ending pauses media and redraws the paused frame; nothing while playing; the timeline's ruler scrub calls it on each move, and the Sound page's meters run while a slice sounds),
  `captureAt(time, compositionId, { bypassFilters?, only?, bare?, flat?, filters? })` (`bare`, with `only`: without its motion, fitted and centered, for a small picture of the clip) (`flat`: clips in space without turn, tilt and depth) (`filters`: values for filters keyed `<module>.<name>`, handed to every picture and frame filter as `FilterInfo.options` for this one capture only: `setPicture` sets them on the capture engine's `EngineFilters.captureOptions`, and the live engine and `createRenderer` never get any) (filters applied unless `bypassFilters`; `only` draws that top-level clip alone over the background, for a clip's own picture: no junction mix with the clip beside it, at Normal with its opacity, its picture filters and the composition's frame filters still running unless `bypassFilters`; `preview.capture.ts`: its own picture-only engine on a detached canvas, polled with timers because frames stop on a hidden window, disposed after 30 s idle; never touches the user's preview; an undecoded frame is an error, not a stale picture; checked on WebKitGTK with the window on another workspace, 45 s hidden, 16 of 16 exact frames; `document.hidden` stayed false there, so nothing may depend on visibility events; not checked on WebView2), `createRenderer({ project, compositionId, mediaUrl? })` (`preview.capture.ts`: a hidden picture-only engine at the composition's full size; `frameAt(time)` waits up to 30 s for every layer and returns RGBA bytes read with `getImageData`, which is what export sends to FFmpeg; the canvas keeps the same 2D context, never `willReadFrequently`; `project` is a snapshot, so later edits don't reach it), `videoLevels()` (`preview.levels.ts`: what the canvas holds for video black and white, measured by `createVideoLevelsMeter` once per kind of color tags (`ProbeMeta.colorTags`) on `media.levelsClip(tags)` with `measureVideoLevels`; `videoLevels()` measures every kind among the files imported. A kind is null when within 6 of 0 and 255, a reading with black above 64 or white below 192 is refused as undecoded, and a failure rejects and is tried again on the next ask. WebKitGTK (GStreamer) expands the range of some kinds and not others, whatever the picture size, measured live: a file that states a matrix but leaves primaries or transfer unstated (`tv/bt709/unknown/unknown`, `tv/bt470bg/unknown/unknown`, what FFmpeg writes for `-colorspace` alone) is drawn squeezed, black at 16 and white at 235, while fully tagged (`tv/bt709/bt709/bt709`, `tv/smpte170m/smpte170m/smpte170m`) and untagged files are drawn right; a full-range file stating every tag draws right, one with no other tag is drawn as video range, which no levels pass can undo. So each video layer, in the live preview, captures and renderers alike, gets the GPU levels pass (`gpu/gpu.levels.ts`, rounding to 8-bit steps like the table it replaced) of its own file's kind: engines ask `videoLevels(mediaId)` at each frame, and asking starts that kind's first measure. A kind not measured yet, not measurable (no FFmpeg, odd tags, a failed measure) or of a file not probed draws as the webview gives it: expanding a picture that is already right crushes its blacks and whites for good, while a squeezed one only looks flat. The live preview redraws when a kind turns out squeezed; `captureAt` and `frameAt` first wait for the first measure of every kind imported to end, either way (`settled(tags)`: a failure is retried only by asking `videoLevels()` again, never per frame). Without WebGL2, video draws as it is), `gpuAvailable()` (whether WebGL2 works here, asked once per kernel with a throwaway runner; the Tint page shows its unavailable panel when false), `previewTransform(clipId, transform | null)` (draws a live transform during a
  canvas gesture without changing the project), `previewProps(clipId, patch | null)`
  (a live patch of any element's values drawn over the saved ones until cleared; groups may be
  partial; a `transform` patch moves any picture, media included), `onPropsOverride(listener)` (fires on set/clear) and `propsOverride(clipId)` (so the
  canvas tools measure the picture being drawn), `viewport` (`store`, `zoomBy`, `panBy`, `fit`), `picture` (`PreviewPictureApi`, `preview.picture.ts`, ephemeral, the live preview only: `view` (a store of `{ bypass, compare, viewer, flat }`), `setBypass(on)` (no filters), `setCompare(wipe | null)` (0…1, clamped: the frame is drawn with filters, then again without them, clipped left of `wipe × width`; the video is drawn twice), `setViewerPasses(id, passes | null)` (passes run last over the whole live canvas, after compare, in the order set; a failure is reported once by `id`), `setFlat(owner, on)` (clips in space are asked to be drawn flat while any owner in `view.flat` does; the engine gets it as `PictureOptions.flat`), `onFrame(listener)` (after each live draw) and `readFrame(maxWidth)` (the live canvas drawn scaled down on a small canvas of its own, `willReadFrequently`, and read with `getImageData`; the live canvas itself never is; null without one). None of these reach captures or `createRenderer`: the controller hands them to the live engine through `PreviewEngine.setPicture`; a capture sets only its own `bypass`, `only` and `flat`),
  `sound` (`PreviewSound`, `preview.sound.ts`, ephemeral, never in the document or an export: `previewMix(trackId | busId | "master", patch | null)` plays a live `LiveMixPatch` (`Partial<TrackMix>`, and the master's `trimDb`) over the saved mix until cleared (on a group, its `volumeDb` and `effects`), for a fader or pan drag that commits one `sound.*` command on release (a patch with `effects` plays a whole live chain: the Channel tab sends the chain with the dragged effect's new values; the same kinds, order and ids only update the nodes, nothing is rebuilt); `setSolo(trackIds)` (none means all sound); `setMonitor({ mono, dim, speakerDb })` (`DEFAULT_MONITOR` is stereo, not dimmed, 0 dB); `levels()` gives `MixLevels`, the instantaneous peak of each track bus, each group bus (by its id, in `tracks`) and the master in dBFS (`-Infinity` for silence), with no peak hold, for a caller to read per frame; `reduction(target)` gives how far the compressors on a track, group (by its id) or the master turn the sound down now, in dB (0 or more, 0 when it has none, they're off or nothing plays), the sum over the strip's compressors of what their worklets last posted (about 30 times a second, the peak since the previous post, only when it changed; the engine keeps the latest in a field, so nothing is allocated per message or per read), read once a frame by a caller, never as React state; `spectrum(into)` fills a `Float32Array` of `SPECTRUM_BINS` (1024) with the master's spectrum in dB per bin (the louder of the two sides, `-Infinity` for silence; bin `i` at `i * rate / (2 * SPECTRUM_BINS)` Hz) and returns the context's sample rate (0 without a graph), reading the master meter's two analysers (no analyser of its own; `Meter.spectrum`), allocation-free, for a caller's own per-frame loop; `loudness()` gives the `LoudnessReading` of the master, measured only while playing, since the last `resetLoudness()` (paused, the last reading stands) (momentary and short-term LUFS, gated integrated LUFS, range in LU, true peak in dBTP, the maximum since the last reset, which never falls back, and `correlation`, left against right over the last 400 ms, −1 to 1, 1 for silence or one side silent: the worklet's meter sums l·r, l·l and r·r per 100 ms step beside the loudness), `-Infinity` where a window hasn't filled, and null until the worklet has posted its first reading, or for good if it couldn't load). Each change makes a new `LiveSound` handed to the engine at once (`PreviewEngine.setSound`), and to a newly attached engine
- **Files:**
  - `preview.clock.ts`: the playhead, driven by `requestAnimationFrame` (`onSeek` tells every `seek`, and nothing else that moves it); listeners are called per
    frame without React. It holds the loop region (`getLoop`, `setLoop(range | null)`; `sound` turns it off while a take records and sets it again after, so a take never wraps,
    `onLoopChange`): ends put in order and clamped to the composition, under one frame
    (`frameDuration` of the open composition) refused (`setLoop` returns false). Playing,
    crossing `to` goes back to `from`; playing from past `to` plays on; setting a loop mid-play
    counts from there (`logic/loop.ts`: `fitLoop`, `loopTime`). An agent's clock (`logic/virtual.clock.ts`) never loops: its loop members are inert.
    The loop is view state, set by the UI through `preview.setLoop` on the user's clock: never in
    the project or history, and no MCP tool (an agent's clock plays nothing). A loop left past a
    shortened composition is clamped, or cleared when under a frame is left; the module does
    this (and keeps the playhead inside) on every project change, with or without a preview on
    screen.
  - `gpu/`: the GPU runner (`createGpuRunner`, `gpu.runner.ts`): one WebGL2 context per engine,
    made the first time it is needed (live, each capture engine, each renderer; passed in
    `EngineOptions.gpu` and disposed with the engine). The only place in the app that creates a
    WebGL context. `run(source, size, passes)` uploads the source once (8-bit, not premultiplied, no
    color-space conversion; `source` may be a list, each into its own texture of
    `GpuContext.sources`, made on demand and deleted with the context), runs `GpuPass`es in order
    (input -1 is the first source, -2 the second, n the output of pass n, as `u_in0`, `u_in1`…; a
    pass reading a source that wasn't given throws) on targets pooled by size and format (`gpu.targets.ts`: `RGBA16F` with
    `EXT_color_buffer_float`, else `RGBA8`; at most 8 free kept), the last one on its canvas, which
    the caller draws before the next `run`. Targets go back to the pool in a `finally`. Uniforms: a
    number is a `float`, 2–4 numbers a `vec`, `gpuInt(…)` an `int`. Data textures
    (`GpuTexture`, `gpu.textures.ts`: `"1d"` as one row, `"2d"`, `"3d"`; bytes `RGBA8`, floats
    `RGBA16F`) are kept by key and uploaded again only when `version` changes, at most 256 (`previewConfig.gpu.kept`, held by `createKept`, `gpu.kept.ts`): after each run (`trim`, never during one, so nothing a run binds goes while it draws) the least recently bound past the cap are deleted, and a key that comes back is uploaded again; 256 holds many frames' worth of visible clips × corrections × tables; they take the units
    after the inputs. A new target is made on unit 0 (bound to the input right after), so a sampler
    a pass leaves unbound never points at the target being drawn, and after each draw the units
    from 1 up that the pass used are emptied (`unbindUnits`): a sampler of a shared program keeps
    the unit it was last set to, so a pooled target left bound there as a pass's second input could
    come back as a later pass's output while that sampler still reads it (a feedback loop, and WebGL
    drops the draw); the `finally` empties them too, so a pass that throws leaves no released target bound. A lost context
    (`webglcontextlost`) is made again on the next `run`; if that fails, `available` is false for good
    and `run` throws `GpuUnavailable` (`gpu.errors.ts`), as it does without WebGL2. `gpu.levels.ts`:
    `levelsPass(levels)`. `gpu.blend.ts`: `BLEND_GLSL`, `vec3 blend(int mode, vec3 base, vec3 top)`
    with modes numbered in `BLEND_MODES` order (W3C formulas, as the canvas), for a filter's own
    fragment (`tint`'s stacked groups call it; its CPU twin is `tint`'s `logic/color/blend.ts`). A
    pass may read any number of earlier outputs (`tint`'s joins read a group's entry and every
    branch); programs are kept by pass key and input count (`gpu.programs.ts`). The engine sends a video
    frame through the levels pass once per draw (a playing video can move on between two draws). The
    live engine (`EngineOptions.capPasses`) runs it no larger than the frame lands on the canvas
    (`logic/capping.ts` `cappedPassSize`, aspect kept) and draws the frame that small onto a 2D canvas
    first (`engine/engine.shrink.ts`), since the upload is the cost. Captures and renderers run at
    full size, so export keeps every pixel. If the GPU fails, video draws uncorrected and the user is
    told once per engine. What WebKitGTK
    offers is in `docs/checks/tint-webgl.md`.
  - `engine/engine.filters.ts` (`EngineFilters`, one per engine): the levels pass, picture and
    frame filters and viewer passes on the engine's runner. Asks the filters (`forClip`,
    `forFrame`, `clipReady`, `frameReady`), uploads each picture once (shrunk first when capped:
    an opaque `ShrinkCanvas` for video, a transparent one for images and placements) and runs its
    levels and every filter's passes in that one `run`; `over(ctx, groups)` runs passes over a
    whole canvas and draws the result back (frame filters at the top, viewer passes). The live cap
    applies to filter passes too. `EngineOptions.filters` (the sorted contributions),
    `filterTarget` and `filterFailed` (live only) wire it; `onDrawn` fires after each draw.
  - `engine/`: the v1 `PreviewEngine`. `engine.html.ts` renders and draws video layers bottom → top,
    each placed with `clipPlacement` (`project`); `engine.slots.ts` pools media elements (reused
    across clips of the same file, so splits play seamlessly; clips starting within 1.5 s are
    preloaded); `engine.sync.ts` keeps elements on the clock and re-seeks only on drift
    (`logic/drift.ts`). The clock moves during a seek and a seek flushes the sound (an audible
    tick), so a seek aims where the clock will be when it lands, using what the slot's last seek
    took (`seekCost`). A seek to the clock itself lands late on long-GOP files, stays over the
    limit and repeats every 500 ms.
    **A sound's `currentTime` is not where it is heard.** WebKitGTK (2.54.6) reports what an element
    in the Web Audio graph has decoded: a second ahead at 1x, two at 2x. Read as drift, that seeks
    (and cuts) the sound on every frame. So drift is measured on `heardPosition` (`logic/heard.ts`),
    which learns that lead after each start or seek; where the position is true, the lead is 0. The
    same buffer has three more effects: a file fires `ended` a second early while its end still
    sounds (`syncSlot` leaves it alone; `play()` would start it over), a sound started in the last
    stretch of its file is seeked as it starts, or it goes back to the beginning, and a paused
    element sounds on until it is seeked (`pauseIdle` does it when a clip ends). Changing the rate
    mid-play skips what was decoded, so a speed ramp still seeks often there.
    Elements are chosen by track kind: clips on video tracks get a `<video>` silenced with
    `volume = 0` (pictures only; WebKitGTK stops handing a `muted` video's frames to the canvas);
    clips on audio tracks get an `<audio>`, also for a video file's sound (same URL, sound only).
    WebKitGTK makes an element's `volume` its system stream's volume, and WirePlumber remembers
    one volume per app and gives it to new streams: the pictures' 0 % landed on the mixer's
    stream and the whole preview went silent. So the app's streams carry
    `state.restore-props=false` (`PULSE_PROP`, set by `src-tauri/src/webview/mod.rs` at start).
    **A `<video>` is never muted, not even for a moment.** WebKitGTK suspends a muted video that
    isn't in the viewport (ours are never on the page) by setting its GStreamer pipeline to NULL,
    and resumes it when unmuted. A suspend that lands while the pipeline is starting (after the
    file's end, a seek, a resume) leaves GStreamer's `playsink` holding a `streamsynchronizer` pad
    while the pad counter goes back to 0; the next start asks for a pad of the same name and the
    web process aborts (`Padname sink_0 is not unique in element streamsynchronizer0`, then
    `gstplaysink.c:3389: assertion failed: (it)`), freezing the app. `syncSlot` used to retry any
    refused `play()` muted: the routine `AbortError` of an element restarted at its end and paused
    when its clip ended (a take records past the composition's end) muted the picture, and Home
    then Play unmuted it. Now only a `NotAllowedError` is retried muted, and only for an
    `<audio>` (an audio element is never suspended). Checked on WebKitGTK 2.54.2 with GStreamer
    1.28.8 in a scratch window: a playing off-page `<video>` muted and unmuted at random moments
    aborts the web process with that exact message within seconds; the same element on the page,
    or never muted, doesn't. The owner's two core dumps showed the crashed pipeline was the
    `<video>` of the picture clip, half-way from READY to PAUSED.
    Images never take a media element: `engine.images.ts` (`ImageCache`) keeps decoded stills and
    frames of animated images by URL, up to a pixel budget, and rasterizes SVGs once. `imageFrames`
    (`media`) names the picture at the clip's own time, looped, and the second ahead is loaded early, so a stretched GIF
    keeps moving; scrubbing moves it too. The engine waits for the picture like any other layer, and a broken one never blocks.
    Each clip is drawn as its element's `picture` says: `source: "media"` through a media element
    as above; any other element (text, a plugin's) with its own `draw(ctx, props, env)`, at
    `clipPlacement(format, size(props), transform, fit)`, the same box the canvas tools use. Props
    are the clip's resolved values with the live override merged over them. The transform is the
    gesture's (`previewTransform`) if any, else the one of the clip as `resolveFrame` placed it. `env.time` is the time since the clip started. A `picture.ready` that says no holds the frame like an undecoded video layer (`logic/readiness.ts`), and clips about to start are asked ahead so their art is loaded in time. `env.ensureFont` is
    `fonts.ensure`; the module redraws on `fonts.onLoaded`; `env.measure` is `canvasTextMeasure`
    (`element`) over the engine's canvas. An element without `picture` is not drawn. Swap engines by
    implementing `PreviewEngine` (`preview.types.ts`).
    **Composite:** a clip at Normal and 100% draws straight onto its target. Any other is painted on `MixCanvases.layer()` and lands once through `landLayer` (`engine.composite.ts`), with `canvasBlend` (`logic/blend.ts`) as the canvas operation, because text paints in several passes that would otherwise blend one by one. Export and captures use the same path. Under a junction a picture has no backdrop, so each clip keeps only its opacity: when both share a mode, the mix draws on `MixCanvases.result()` and that lands with the mode; when they differ it lands Normal for the overlap. Inside a placement a clip blends with what's in that composition; the placement's own mode blends with what's under it.

    **Masks and mattes:** a clip with an enabled mask (`orderedMasks`, a drag's `previewProps` `masks` merged over them by id, shape into shape: `logic/masks.ts` `liveMasks`) or a usable matte takes the layer path even at Normal 100%: `paint` returns the clip's `MaskMapping` (`maskPlacement`, from the same size and transform its draw path used), `MaskPainter` (`engine.masks.ts`, one per engine) draws the masks into one alpha canvas and the layer is cut with `destination-in`, then with the matte, then lands as before. Each mask is filled on a scratch canvas through the mapping × `kx`/`ky` (`engine.maskshapes.ts`: `maskOutline` as Béziers, linear and mirror as a half-plane or band from `maskLine` moved by the expansion; an outline's expansion is a round-joined stroke `2|e|·min(|sx|·kx, |sy|·ky)` canvas px wide, added or cut; invert, and intersect, flip it with `xor`), feathered on the GPU (`gpu/gpu.mask.ts` `blurPasses`, a separable Gaussian, colour weighted by alpha, which `motion` uses too, sigma `feather / 2 × |s| × k` per axis; above 16 px it runs on a copy shrunk by `ceil(sigma / 16)` and is drawn back scaled up), and combined at its opacity: Add `source-over`, Subtract `destination-out`, Intersect `destination-out` of the inverted shape, Difference `xor`; the canvas starts opaque when the first mode is Subtract or Intersect. **Masks from a matte file** (a kind with a `maskSources` entry: auto masks; `engine.mattes.ts` `MaskMattes`): in `prepare()`, each enabled such mask of a visible media clip asks `url` (with `live`: the live preview, `filterTarget` `"preview"`, where a source may leave a mask being edited off); a video matte gets a pooled element of its own at path `<clip path>#mask:<mask id>` (kept in `release`'s needed set with its clip, also for upcoming clips; a top-level path has no `/`, so like its clip it never counts against the nested-elements cap), synced like the clip (its rate while playing, paused and frame-exact otherwise) at `logic/masks.ts` `matteTimeAt` (the source time minus `from`; for a reversed clip, in the matte's reversed copy, mirrored on that element's own `duration` as the picture's copy is, since a copy is a frame longer than `to − from`, which stands in until its length is known; null outside `from..to`), and the frame waits for it as for the clip (`hasFrame`, rule 22); a still's matte (one PNG) comes from `ImageCache` and is waited for the same way. A capture's `only` asks nothing. At draw, a mask whose kind has a source but no matte frame now (no `url`, outside the range, not decoded) is left out, so it counts as off. `MaskPainter.masks` then draws the matte where `rasterize` would: `matteShape` runs the frame, shrunk to no larger than it lands, through `matteAlphaPass` (`gpu/gpu.mask.ts`, key `mask.matte`: Rec. 709 luma remapped `(l − 16/255) / (219/255)`, clamped; WebKitGTK draws the matte's `tv/bt709/unknown/unknown` tags squeezed, so luma comes in limited range), then for an expansion `e` a Gaussian of sigma `|e| / 1.2816` (in run px; above 16 the run shrinks more) and `levelPass` (key `mask.level`: `0..0.2` grows, `0.8..1` shrinks, moving the edge by `e`), all in one `run`; the result is drawn over the fitted picture rect (`clipPlacement` of the matte's size at the identity transform, which has the picture's aspect) through the mask mapping (rule 23), inverted with `xor`, then feathered, faded and combined as every mask. **Mattes:** `resolveFrame` gives each level its `mattes` (`matteTracks`, from `project`: video tracks named by any clip's `matte` in that composition, not its own track and not from a track that is itself named, so no chains), drawn before the track loop with `drawTrack` into canvases `MaskPainter` owns per placement path and track (never a `MixCanvases` slot, which a junction being mixed may hold), their clips' own mattes ignored, then skipped by the loop like hidden tracks. A clip's matte counts when its track names a matte and isn't one (`usableMatte`, from `project`). Alpha cuts with the track as drawn (`destination-out` inverted); luma runs `lumaAlphaPass` (Rec. 709 luma × alpha, inverted `1 −` that). An empty matte track shows nothing (inverted: everything). Hiding a matte track changes nothing: `prepare()` waits for its frames and `resolveFrame` still resolves its placements. Placements resolve their own mattes. A capture's `only` skips masks and matte; `bypass` keeps them (they aren't filters). GPU failure: a capture or an export (`filterTarget` not `"preview"`) throws; the live preview draws hard edges and luma as alpha, and `maskFailed` (`PreviewFilters.maskFailed`) tells the user once per kernel.
    **Clips redrawn at a time** (`clipMixes`, `engine.clipmix.ts`): a clip for which a contribution's `at` gives a `ClipMixFrame` is painted on a canvas of its own box where it lands (its bounds when turned, and the element's `overflow`) plus the room its `reach(clip)` asks for, not on the full-frame layer, so what is outside the frame is there too. It is cut there by its masks and matte, goes through each mix in turn (`runMix`, as a junction's: same `env`, same GPU rules) and lands with its blend mode and opacity. `from` says what the mix gets as `a`: nothing (one clear pixel) or a copy of the clip. `ClipMixer` keeps the canvases by clip path and sizes them only when the box changes; `sweep`, after each frame, lets go of those not used. `env.clip` (`MixClip`) tells a mix the clip's own size as placed, how much it is scaled and where its bounds are on the canvas, so what it measures doesn't change with the room or a turn. A canvas over `previewConfig.clipMix`, all the rooms included, is drawn smaller, never cut. An `at` or a `reach` that throws, or a room that isn't a number, leaves that mix out: the clip is drawn without it, with one line in the log. Clips with none take the paths above and make nothing. The clip `at` gets has the live `motion`, so a `bare` capture has none.
    **Junctions (the mixing hook):** during a junction's overlap a video track has two active
    clips. `engine.mix.ts` (`drawTrack`) draws each with the normal placement path into one of
    two pooled full-frame offscreen canvases (`MixCanvases`: default accelerated 2D canvases,
    never `willReadFrequently`), then calls the kind's `mix(ctx, a, b, progress, props, env)` on
    the main canvas in that track's place in the bottom → top order, inside `save`/`restore` in a `try/finally`: a mix that throws is logged
    once per engine and that frame shows the right picture over the left. `env` has the format,
    `kx`/`ky`, `elapsed` (seconds since the overlap started) and `random()`, a generator seeded by
    the junction id and re-created each frame (`logic/random.ts`), so noise is the same on every
    frame. `runMix` (`engine.mixrun.ts`) makes the `env` and runs one mix. `env.gpu` (`MixGpu`) runs passes on the engine's runner over the mix's sources (the
    pool's canvases), only while the runner is `available`; the engine builds its `MixGpuHost`
    once (`createMixGpuHost`: `runner`, the `MixGpu` over it, `strict` when `filterTarget` isn't
    `"preview"`, `withoutGpu`). When `strict`, any error of a `run` (a lost context, a shader that
    doesn't compile) comes out as `GpuUnavailable` with the original as `cause`. A mix without
    `gpu` draws its 2D path and calls `env.withoutGpu()`: in the live preview that is
    `EngineOptions.mixWithoutGpu` (`PreviewFilters.mixWithoutGpu`, one notice per kernel); in a
    capture or an export it throws `GpuUnavailable`, and a mix that throws `GpuUnavailable` there is
    rethrown, failing the frame instead of the right-over-left fallback, so an export never writes
    the plainer look. A kind without `mix` (or a kind that isn't registered) draws nothing extra: the clips
    draw in start order, so the right covers the left. Nothing here is transition-specific. The frame is painted only when both clips' frames are ready
    (rule 22). Each clip id has its own element (the pool only reuses a _free_ one), so the two
    halves of a split joined by a junction play at once; the right clip is preloaded from
    `start - 1.5 s` like any upcoming clip, and waiting pictures are silenced with volume 0, not
    `muted`, so their frame is drawable when the overlap starts. A split with no junction still
    reuses the warm element. `engine.audio.ts` sets each element's sound: linked sound clips
    overlapping under a junction get an equal-power crossfade (`soundGains`, `crossfadeGains` in
    `logic/junctions.ts`), the left clip at its end and the right at its start, which `fadeLevel`
    (`project`) folds into the clip's own fades as the export does.
    **Sound: one graph.** Every element of an audio track goes through Web Audio (`engine.audiograph.ts`; an element's own chain and the pitch worklet are in `engine.soundchain.ts`), so every sound is metered:
    `element → clip chain (pitch, EQ, pan, level, inner lines) → track bus (upmix, effects, pan, fader, solo, meter) → group bus, when the track sends to one (effects, fader, meter) → master (fader, pan, effects, meter) → monitor (mono, dim, speaker) → destination`.
    The AudioContext and its buses are made when the first sound element is attached, never after the graph is disposed; `resume()` is never awaited (`docs/checks/audio-preview.md`). What the mix was checked against (export loudness, pan, defaults against the old graph, and the hand checks still open): `docs/checks/sound-mix.md`. If they can't be made, the user is told once per engine and it isn't tried again: every element plays plain. An element takes one `MediaElementSource`, ever: once attached it stays attached and plays at volume 1. One that fails plays plain at its own level, outside the mix, and the user is told once per element with `notify("error", …)` naming the file. `busOf` never makes a context: before one exists it gives nothing. The pool hands an element to clips of any track, so `voiceSlot` calls `chain.routeTo(graph.busOf(trackId))` each frame (a no-op unless the bus changed). A clip sounds through the bus of its top-level track; a clip inside a placed composition goes through the bus of the track the placement sits on, with each inner track's volume and pan applied in its own chain through `soundInPlacement` (`project`; the export folds the same way), with the volume of the group it sends to there (`trackBus`), the pans of inner tracks summed (`placeSound(composition, track, …)` in `logic/mix.ts`). Inner tracks' `muted` silences the element as before, and so does a muted inner group (`mutedInPlacement`); inner effects (a track's, a group's, the master's) and the inner master's level aren't heard from outside.
    `engine.soundnodes.ts` holds the parts chains and buses share (`createUpmix`, `createEqFilters`, `setBand`, `createPanner`, and `glide`, which moves a parameter over 10 ms without a click). `engine.mixbus.ts` (`createMixBus`) makes a bus per audio track of the open composition, starting at its pan and level so a muted or soloed-out track never blips, and drops it when the track goes. **Groups:** a group (`MixUpdate.groups`, from `CompositionMix.buses` with live values over them) is the same bus (`createTrackBus`, centred, solo always 1, no line) made first in each `mix`, into the master; a track whose `TrackMix.busId` names one goes into its input instead of the master (`routeBus` reconnects the track's last node when that changes), and a group is dropped only after its tracks are routed away. A group's `muted` sets its fader to 0, and `mixUpdateOf` gives each of its tracks `muted` too, so they are silent and key no duck, as a muted track; a track naming a group not in the update goes to the master, as in the export; solo stays on the track buses, so a soloed track is heard through its group. A duck may sit on a group and listen to groups: `keyOf` gives a group's fader too (after its fader, before nothing: a group has no solo). `levels()` has each group's meter under its id beside the tracks'; the master meter sits after the master fader, before the monitor. **Master:** its fader is a `createFaderLevel` as a track bus's (its `volumeDb` plus its input trim `trimDb`, the same stage as the export's master level, 0 when `muted`, or its `volumeLine` with the volume on top, followed with the buses on `follow`), then a `StereoPannerNode` for its `pan` (a balance with a track pan's law, as the export's `pan_filter`), then its effects. A muted master meters and measures silence, as a muted track's bus does: the meters and the loudness show what is heard and exported. Mono sums both sides into each speaker through a `ChannelMergerNode` at half each, Dim is −20 dB. A track's `muted` sets the bus fader to 0 and solo sets a gain of its own after it to 0, never the elements, so sync isn't disturbed. **Volume line:** the fader is set by `engine.line.ts` (`createFaderLevel`, one per bus, `TrackBus.level`): the track's volume, 0 when muted, or with a `TrackMix.volumeLine` the line with the volume as an offset in dB on top (`logic/line.ts`: `lineLevel`, `lineSchedule`). It is the same node the fader is, so the effects before it, a duck's key (taken after it) and solo (after it) keep their order, as in the export; mute and solo work as without a line, and switching Mix A/B swaps the line with the rest. While playing, the line is scheduled on the fader's gain with `linearRampToValueAtTime` a second ahead, at each key (`project`'s `keyMoments`, and 1 ms before each, so a Hold stays a step) and every 100 ms of timeline time between (a straight dB line is a curve in gain; these are the times the export reads it at), topped up when less than half a second is left, never past `until` (the render's: where playback stops or goes round, a loop's end or the composition's; the controller passes it, so a wrap or the end has no blip), and scheduled again (after `cancelAndHoldAtTime`, or a hold by hand where WebKit lacks it, reaching the line over 10 ms) when the playhead is more than 100 ms from where the schedule has it (a seek, a loop) or the line, the volume or the mute changes. Paused, it glides to the line's level at the playhead. The engine calls `SoundMix.follow(time, playing, until)` at each `render` (`SoundGraph.follow`, `MixBus.follow`), which costs nothing for a bus without a line. Inside a placed composition, an inner track's line applies too, as its volume does: the engine gives each voice the lines of the inner tracks around it (`Voice.lines`, `Nesting.lines`), each a `LineAt` with its `shift` (its composition's time minus the playhead's), and the element's chain plays them on a gain of its own after the level (`SoundChain.follow`, the same `createFaderLevel`, started at the playhead), the lines added in dB, while the level glides each frame as before. Nothing is allocated per frame for it: the lists come from the engine's `createLineLists` (`engine.line.ts`), made once per (lines above, line, shift) and handed back the same, so a chain and a fader compare them by identity and only a change reaches `FaderLevel.set`; a voice outside a placement has `NO_LINES`; the engine's `SoundClock` is one object set in place at each `render`. The scheduler maps timeline time 1:1 to the context's: the clock plays at 1x. Solo outlives a deleted track and a switch of composition, so `mixUpdateOf` keeps only the solo ids that are tracks of the open composition; none left means no solo. `engine.meters.ts` (`createMeter`) splits a bus to one `AnalyserNode` per side and reads the largest sample of the last 2048. `engine.soundmix.ts` (`createSoundMix`) is the engine's sound side: the graph, the `LiveSound` from the controller (`setSound`), `levels()`, `heard` (`createSoundAtSpeed`), and `update(project, composition)`, called at each frame, which calls `graph.mix(mixUpdateOf(...))` (`logic/mix.ts`) only when the project's tracks, the open composition or the `LiveSound` changed, never per frame; live values win over the document's until cleared. A picture-only engine has no graph.

    **Effects.** A bus plays its track's `effects` (`SoundEffect`, from `project`) in the user's order: `input → [effects] → pan → fader → solo → meter`; the master's run after its fader and before its meter, the loudness tap and the monitor, so a limiter there is the last thing before them. `engine.effects.ts` (`createEffectChain(context, from, to, dynamics)`) makes a chain between two nodes it doesn't own. `eq` is the clip's six biquads (`createEqFilters`/`setBand`); every other live kind is one `AudioWorkletNode` running `dynamics.worklet.ts`, a thin wrapper over `createEffectRunner` (`logic/effects.ts`), which runs any kind by `kind` on stereo blocks over the pure ports in `logic/` (one detector for both sides). Noise reduction plays a rendered file instead, so it has no node. A chain is rebuilt only when its kinds, order or ids change, or the worklet becomes ready or fails; any other change posts the effect to its node (`DynamicsCommand`, when the effect object changed) or sets the biquads, and the processor keeps its state, so a drag doesn't click. Off, an effect passes the sound through and its state stands still; turned back on it starts from rest (envelope, de-esser, the limiter's lookahead and schedule), so no old sound replays. A duck's node has a second input: the sum (a stereo `GainNode`) of the tracks it listens to after their faders and before their solo gain, so the key follows their level and mute but not solo, which is only how the user listens and which the export doesn't have; `mix` makes and levels every bus first and sets chains after, so the listened buses exist, and rewires the key when `listensTo` changes or a listened bus comes or goes. The tracks inside a placed composition keep their effects to themselves: from outside only their volume and pan are heard. The worklet's runner (`EffectRunner.takeReduction`) tracks the lowest gain of a compressor, makeup left out, and the worklet posts it as dB (a plain number, `EffectChain.reduction()`/`EffectStage.reduction()` sum it per bus, `MixBus.reduction(target)`). `engine.dynamics.ts` (`createDynamicsNodes`) loads the worklet once per context, in the background; until it's ready, dynamics effects pass dry. If it can't load, a node can't be made or a processor fails later (`onprocessorerror`), the user is told once per engine, the chains rebuild without worklet nodes and play dry from then on; playback never breaks. The limiter delays its bus by 255 samples at 48 kHz (its 5 ms lookahead plus the true-peak interpolator's 16), as the export's chain does.

    **Loudness.** `engine.loudness.ts` (`createLoudnessTap`) loads `loudness.worklet.ts` (bundled as a URL with `?worker&url`, the way `engine.soundchain.ts` loads the pitch processor) and connects the master, after its fader, to it, beside the monitor (Mono, Dim and the speaker don't reach it); the node also goes to the destination so the context keeps running it, but it writes no output. The worklet is a thin wrapper over the pure `createLoudnessMeter` (`logic/loudness.ts`: K-weighting derived for any sample rate in `kweight.ts`, 400 ms blocks every 100 ms, gating in `gating.ts` as histograms of a hundredth of an LU so memory doesn't grow however long it plays, true peak by 4x oversampling in `truepeak.ts`, with the filter FFmpeg's resampler builds by default (a Kaiser-windowed sinc, beta 9, 32 taps per phase), so it reads as `ebur128`'s true peak does; the limiter listens with the same `PHASES`) and posts a reading every 100 ms; the main thread keeps the latest. It works only while active: the engine calls `SoundMix.setPlaying` at each `render` (with `playing`) and on `pauseAll`, the tap posts `{ active }` to the worklet only when it changes (`LoudnessCommand`), and a tap that loads later starts from the graph's last state. Inactive, the worklet neither measures nor posts, so paused time doesn't count and the last reading stands (momentary and short-term don't fall to −∞ on a pause). `resetLoudness()` posts `{ reset: n }`, and readings from before it (older `generation`) are ignored. The graph opens it once per engine: if the worklet can't load, or its processor fails later (`onprocessorerror`), the user is told once and loudness reads null from then on while everything else goes on. The master's gain is set outright by the first mix; later changes glide.

  - `logic/`: `junctions.ts` (`activeJunctions(project, trackId, time)`: overlapping junctions
    under the playhead with their `progress` and `elapsed`; `crossfadeGains(progress)`;
    `soundGains(project, composition, time)`), `random.ts` (`seededRandom(seed)`), `drift.ts`
    (`driftSeek(state)`: where to seek a playing element, or `null`), `heard.ts`
    (`heardPosition(state)`: where a playing sound element is heard, and its lead), `db.ts` (`peakToDb(peak)`:
    a linear peak in dBFS, `-Infinity` for silence, shared by the meters and the true peak; exported, for the Sound page's microphone meter),
    `dynamics.ts` (the one dynamics core, a port of FFmpeg's detector and gain curve: `compressorCurve(params, sampleRate)` (`acompressor`), `gateCurve(gate, sampleRate)` (`agate`, downward expansion, its default knee and `GATE_RANGE`) and `duckCurve(duck, sampleRate)` (`sidechaincompress` at `DUCK_THRESHOLD_DB`, `DUCK_RATIO`, with `mix = 1 − 10^(depthDb/20)` so the track goes down by `depthDb` at most) each work out a `DynamicsCurve` once per settings change; `dynamicsGain(state, curve, level)` moves the detector (`createDynamicsState()`) by one level and gives the factor for the whole frame, so stereo is linked as FFmpeg's `link=average` (`linkedLevel(left, right)`); `dynamicsStep(state, curve, input)` is one mono sample; pure and allocation-free for a worklet; `dynamicsTransfer(effect)`, exported, gives a compressor's or gate's steady curve in dBFS through that same `dynamicsGain`, for the Sound page's transfer graph), `effects.ts` (`createEffectRunner(sampleRate)`: one dynamics effect of any kind on stereo blocks, what the worklet runs), `deesser.ts` (`deesserStep(state, settings, sample)`: FFmpeg's `deesser`, one channel; `deesserFrequency(hz)` is its `f`) and `limiter.ts` (`limiterStep(state, settings, frame)`: FFmpeg's `alimiter` with a 5 ms lookahead, in place on an interleaved frame, never over the ceiling in sample peaks; `truePeakLimiterStep(state, settings, frame)`, what the effect runs: `alimiter` over a wide frame of each channel delayed by `TAPS / 2` samples and its three in-between samples from `truepeak.ts`, one gain for all, so the true peak stays at the ceiling too; the output is 255 samples late at 48 kHz). Every one matches ffmpeg n9.0.2 to float precision; the check, and the exact filter each effect must be exported as (`detection=peak`, the limiter's `level=disabled`, the de-esser's `f`, the duck's `mix`), are in
    `docs/checks/sound-dynamics.md`.
  - `logic/frame.ts`: `resolveFrame(project, compositionId, time, options)`: a composition at a time as a tree, descending into placements at their local time (`sourceIn + time - start`). Every clip has a `path` of placement ids (`outer/inner`), because one original can be on screen twice: slots, needed sets and canvases key on it, never the bare clip id. A placement on a video track shows only pictures, on an audio track only sound; a hidden track shows nothing inside, unless it is a matte track (each level carries its `mattes`).
  - `engine/engine.nested.ts`: `NestedCanvases`: one transparent canvas per placement on screen (capped at the preview's size), with its own `MixCanvases`, since a transition inside a placement must not share canvases with one around it. Inner clips draw as saved: live gestures only touch the open composition. The background colour only fills the top level. Above 12 elements in a frame, inner clips are left out and the user is told once.
  - `preview.controller.ts`: wires clock, engine, project and media (injected, so it runs in
    node). It draws the composition the user has open (`project`'s `view`); an agent's clock runs on the length of its own open composition, and `captureAt(time, compositionId)` draws any composition. `logic/playheads.ts`: each composition keeps its playhead and its loop, restored on a switch (a remembered loop that no longer fits is cleared). Renders every frame while playing, on demand while paused.
  - `preview.viewport.ts`: viewer zoom/pan state (view only, not undoable).
  - `ui/press.ts`: `onPressInPlay(playback, refresh)`, exported: what follows the playhead without rendering (`transform`'s layers, `inspector`'s `useClipAtPlayhead`) is brought up to date and rendered as a press starts during playback, before any handler of the press runs.
  - `ui/`: `PreviewStage` (exported, with `PlayButton` and `Timecode`, for a page of its own; `bare`: no overlays, so no canvas tools, and fitted 22 px in from the stage's edges, ignoring and not changing the viewer's zoom and pan, with `FieldGuide` drawn over the frame itself; `children`: a layer of the page's own over the frame, sized to it (the Subtitles page picks cues with it); `Timecode compact`: the time alone, `mm:ss` with `.cc` muted in `--subtle-foreground`, both written through the DOM on each tick, and no length) (frame + overlays, placed imperatively by `stage.layout.hook.ts`;
    Ctrl/Cmd + wheel zooms at the pointer, wheel and middle-drag pan via
    `stage.navigation.hook.ts`; while `picture.view.compare` is set it shows `WipeLine`, whose drag moves the line through `--wipe` with no React state and calls `setCompare` once on release), `Transport` (`Timecode`, `PlayButton`, `ViewerZoom`).
  - Native (`src-tauri/src/webview`, Linux): WebKitGTK 2.54 repainted only part of the canvas
    layer on screen (a strip at the right of the video stayed black or showed an old frame, and
    sometimes the whole picture stayed black while audio played) although the canvas pixels were
    right. The webview turns WebKit's damage tracking off (`PropagateDamagingInformation`,
    `UseDamagingInformationForCompositing`); `CLOUDY_CLIP_WEBKIT_DAMAGE=1` keeps it, to check
    whether a WebKit update fixed it. A CPU canvas (`willReadFrequently`) is not an option: it
    draws video frames black.
- **Not yet:** safe zones, fullscreen, previous/next frame buttons.

| Command                                                 | MCP tool                        | Notes                                     |
| ------------------------------------------------------- | ------------------------------- | ----------------------------------------- |
| `preview.play` / `preview.pause` / `preview.togglePlay` | `preview_play`, `preview_pause` |                                           |
| `preview.seek`                                          | `preview_seek`                  |                                           |
| `preview.setLoop`                                       | —                               | `range` or null; `preview.loop_too_short` |
| —                                                       | `preview_capture_frame`         | PNG of the preview, optionally at a time  |

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # What this folder exports.
preview.capture.ts  # createCapture: Captures frames on an engine of its own, on a canvas that is never shown. Also createFrameRenderer.
preview.clock.ts  # Creates the playback clock.
preview.commands.ts  # play: Starts playback from the playhead. Also pause, togglePlay, seek, setLoop, previewCommands.
preview.config.ts  # The numbers the preview module works with.
preview.controller.ts  # Creates the preview controller of one kernel.
preview.filters.ts  # The filters of one kernel for its engines: the contributions to `pictureFilters` and `frameFilters`, sorted again only when they change, and a filter…
preview.levels.ts  # measureVideoLevels: Measures how video is drawn on a canvas, on a clip of black on the left and white on the right. Also createVideoLevelsMeter.
preview.mcp.ts  # MCP tools.
preview.module.ts  # The playback clock, the preview engine and the preview panel.
preview.picture.ts  # The live preview's picture state of one kernel: bypass, compare, the viewer's passes and who wants it flat, the listeners told after each live draw,…
preview.points.ts  # previewOverlays: Layers over the preview frame (selection boxes, guides). Also pictureFilters, frameFilters, clipMixes, maskSources.
preview.ref.ts  # Handle of the preview module: pass it to `require` / `useModule`.
preview.scrub.ts  # SCRUB_SLICE_MS: How long one slice of sound plays. Also createScrub.
preview.sound.ts  # What the user hears beside the document, kept per kernel and handed to whichever engine is attached.
preview.types.ts  # Types: TimeListener, LoopRange, PlayheadPlace, PlaybackClock, PreviewEngine, MonitorState, StereoLevel, MixLevels, +55.
preview.viewport.ts  # MIN_ZOOM: Smallest viewer zoom (relative to fit). Also MAX_ZOOM, zoomAround, createViewport.
engine/
  dynamics.worklet.ts  # Audio worklet that runs a chain's gates, compressors, de-essers, limiters and ducking.
  engine.audio.ts  # elementUrl: The file a clip's element plays. Also createSoundAtSpeed, voiceSlot, quietSlot.
  engine.audiograph.ts  # Web Audio for the sound elements of one engine, made the first time one needs it.
  engine.clipmix.ts  # Redraws clips' pictures through mixes (`clipMixes`), each on canvases the size of the clip's own box.
  engine.composite.ts  # landLayer: Lands a finished picture on `target` with its blend mode and opacity, as one image, so a picture painted in several passes (text) fades and blends as… Also cutLayer.
  engine.dynamics.ts  # Loads the dynamics worklet into a context, once per engine, in the background.
  engine.effects.ts  # The effects between `from` and `to`, in the user's order.
  engine.filters.ts  # The GPU side of one engine's pictures: a video frame's levels, the picture and frame filters, and the viewer's passes.
  engine.html.ts  # Preview engine built on HTML media elements and a 2D canvas. - One pooled `<video>`/`<audio>` per active clip, plus one per clip about to start. - El…
  engine.images.ts  # Decoded images of one engine, keyed by URL: stills and the frames of animated images.
  engine.line.ts  # NO_LINES: No volume lines: the one list every voice outside a placement, and every chain, starts with. Also createFaderLevel, createLineLists.
  engine.loudness.ts  # Loads the loudness worklet into a context and listens to `source` with it.
  engine.masks.ts  # Draws a clip's masks into one alpha canvas and turns a drawn matte track into the alpha it cuts with.
  engine.maskshapes.ts  # One mask's shape, opaque, on `s` (cleared first): its outline through `mapping` × `kx`/`ky`, grown or shrunk by a round-joined stroke of the expansio…
  engine.mattes.ts  # The matte files of masks whose kind has a source (`maskSources`: an auto mask's), for one engine.
  engine.meters.ts  # SILENCE: No sound on either side. Also NO_LEVELS, createMeter.
  engine.mix.ts  # MixCanvases: Pooled full-frame offscreen canvases, sized like the main canvas: a junction's two pictures before its `mix` combines them, its result when that blen… Also drawTrack.
  engine.mixbus.ts  # The buses of one context: a bus per audio track of the open composition and one per group, made and dropped as they come and go; a track goes into it…
  engine.mixrun.ts  # Runs one mix, a junction's or a clip's, and how it reaches the GPU.
  engine.nested.ts  # The transparent canvases composition clips are drawn into, one per placement on screen.
  engine.shrink.ts  # A 2D canvas a picture is drawn onto at a smaller size before it goes to the GPU, so the upload, which is most of a pass's cost, stays small.
  engine.slots.ts  # Pooled `<video>`/`<audio>` elements, one per active or upcoming clip.
  engine.soundchain.ts  # PITCH_LEAD_SECONDS: What the pitch worklet holds back, in seconds, measured on WebKitGTK (see `docs/checks/audio-preview.md`). Also loadPitch, createChain.
  engine.soundmix.ts  # The sound side of one engine: its graph, the live sound from the controller, and when the buses are set.
  engine.soundnodes.ts  # glide: Moves a parameter to a value over `GLIDE`, without a click. Also createUpmix, createEqFilters, setBand, createPanner.
  engine.sync.ts  # RAMP_RATE_STEP: A ramp's rate moves every frame; a smaller change than this isn't worth setting. Also syncSlot, markStart, seekSlot.
  engine.types.ts  # Types: Slot, SoundChain, MixTrack, MixGroup, MixUpdate, SoundGraph, Nesting, Placed, +39.
  loudness.worklet.ts  # Audio worklet that measures loudness while the sound plays.
gpu/
  gpu.blend.ts  # GLSL of every blend mode, as the canvas does them (W3C Compositing and Blending): declares `vec3 blend(int mode, vec3 base, vec3 top)`, where `mode`…
  gpu.errors.ts  # Thrown by a runner without WebGL2: none at all, or a lost context that couldn't be made again.
  gpu.kept.ts  # Things kept by key, the least recently used let go past `cap`, only by `trim`.
  gpu.levels.ts  # Gives a video frame back its full range, for a webview that squeezes it (WebKitGTK does): `black` goes to 0 and `white` to 255, on the source.
  gpu.mask.ts  # MAX_BLUR_SIGMA: The widest sigma a blur pass takes, in pixels of what it runs on; a larger one runs shrunk. Also blurPasses, lumaAlphaPass, matteAlphaPass, levelPass.
  gpu.programs.ts  # gpuInt: Marks a uniform value as `int` (`ivec2`…`ivec4` for 2 to 4 numbers). Also createPrograms, setUniforms, setSampler.
  gpu.runner.ts  # Creates a runner with a WebGL2 context of its own, made the first time it is needed.
  gpu.targets.ts  # Framebuffers for pass outputs: half-float (`RGBA16F`, needs `EXT_color_buffer_float`) or 8-bit (`RGBA8`).
  gpu.textures.ts  # createTexture: Creates an empty texture of `target` sampled linearly and clamped at the edges. Also uploadSource, createDataTextures.
  gpu.types.ts  # Types: GpuRunner, GpuTarget, GpuTargets, GpuProgram, GpuPrograms, Kept, GpuDataTextures, GpuContext.
logic/
  blend.ts  # The canvas operation of a blend mode.
  capping.ts  # The size a picture's GPU passes run at in the live preview: its own size, or smaller when it lands smaller on the canvas (`kx`, `ky` are canvas pixel…
  chain.ts  # Puts groups of passes one after another, for one `run`: in each group, input -1 becomes the last output before the group (the source for the first) a…
  clipmix.ts  # The size of the canvases a clip is redrawn on.
  db.ts  # A linear peak in dB (full scale is 0), `-Infinity` for silence.
  deesser.ts  # DEESSER_MAX: FFmpeg's `m` (the most it takes away, 0 to 1): its default, 24 dB. Also deesserFrequency, resetDeesser, createDeesserState, deesserSettings, deesserStep.
  drift.ts  # MAX_DRIFT_SECONDS: While playing, a media element further than this from the clock is re-seeked. Also INITIAL_SEEK_COST, MAX_SEEK_AHEAD, driftSeek.
  dynamics.ts  # createDynamicsState: A detector at rest, before the first sample. Also DEFAULT_KNEE, GATE_RANGE, DUCK_THRESHOLD_DB, DUCK_RATIO, compressorCurve, gateCurve, duckCurve, linkedLevel, +3.
  effects.ts  # Runs one effect on stereo blocks.
  frame.ts  # A composition at a time, as a tree: its tracks, the clips under `time` on each, and inside each placement what its own composition shows at its local…
  gating.ts  # ABSOLUTE_GATE: The absolute gate of BS.1770-4 and EBU Tech 3342, in LUFS. Also toLoudness, createHistogram.
  heard.ts  # Where a playing sound element is heard, and how far ahead of that it reports (its lead).
  junctions.ts  # activeJunctions: Overlapping junctions under `time` on a track: progress = (time - right.start) / duration. Also crossfadeGains, soundGains.
  kweight.ts  # shelfCoefficients: Stage 1, the head's shelf, derived for any sample rate. Also rlbCoefficients, createBiquadRun.
  limiter.ts  # LIMITER_LOOKAHEAD_MS: The lookahead, FFmpeg's default `attack`, in ms. Also createLimiter, resetLimiter, limiterSettings, limiterStep, createTruePeakLimiter, resetTruePeakLimiter, truePeakLimiterStep.
  line.ts  # lineLevel: A level at a playhead time: the volume lines (each read on its own composition's clock) added in dB, with `offsetDb` on top, linear. Also lineSchedule, sameLines.
  loop.ts  # fitLoop: A loop region as the clock keeps it: ends in order, rounded and clamped to `[0, duration]`; null when what's left is shorter than one frame. Also loopTime.
  loudness.ts  # NO_LOUDNESS: What a meter reads before any sound: nothing measured, no range. Also createLoudnessMeter.
  masks.ts  # liveMasks: A clip's enabled masks in order, with a drag's live values (`previewProps`' `masks`) over them. Also matteTimeAt.
  mix.ts  # mixUpdateOf: The open composition's mix (its tracks, groups and master) with the live values over it, for the buses. Also DEFAULT_MONITOR, NO_LIVE_SOUND, placeSound, mutedInPlacement.
  playheads.ts  # Remembers where the playhead was in each composition, and its loop.
  random.ts  # A deterministic random in [0, 1) seeded by a string (mulberry32 over an FNV-1a hash).
  readiness.ts  # picturesSettled: Whether every visible clip that paints itself has its picture ready. Also filtersReady.
  spectrum.ts  # Bins of the master's spectrum (`PreviewSound.spectrum`): half the analyser's 2048-sample window.
  truepeak.ts  # createTruePeak: True peak by 4x oversampling: the largest of the samples and the three samples between each pair, as a linear value. Also TAPS, PHASES.
  virtual.clock.ts  # A collaborator's playhead.
ui/
  FieldGuide.tsx  # The animator's frame chart around the picture: centre lines out to the stage's edges and four red pencil corners.
  PlayButton.tsx  # Plays or pauses the timeline.
  PreviewPanel.tsx  # The preview panel: the stage with the frame, and the transport bar under it.
  PreviewStage.tsx  # The dark stage around the frame.
  Timecode.tsx  # Current time / project length (or, `compact`, the time alone).
  Transport.tsx  # The bar under the preview: timecode, play/pause, viewer zoom and the format picker.
  ViewerZoom.tsx  # Viewer zoom: out, the current level (click to fit), in.
  WipeLine.tsx  # The compare wipe over the frame: left of the line the picture without filters, right of it with them.
  index.ts  # What this folder exports.
  press.ts  # Calls `refresh` when a press starts while it plays, before anything on the page gets it, and renders what it sets at once.
  stage.layout.hook.ts  # Sizes and places the frame from the stage size, the project format and the viewer's zoom and pan.
  stage.navigation.hook.ts  # Viewer navigation on the stage: Ctrl/Cmd + wheel zooms at the pointer, wheel and middle-drag pan.
```

<!-- file-tree:end -->
