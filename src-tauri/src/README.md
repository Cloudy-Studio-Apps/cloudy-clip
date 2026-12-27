# The native side

What the webview can't do itself: streaming media over a loopback server, running FFmpeg, the MCP
server, files on disk and the auto mask model. Business logic stays in TypeScript.

One folder per module, each registering its own Tauri commands from its `setup`; `lib.rs` only calls
them. The frontend module of the same name is the only one that invokes a folder's commands (`mcp/`
answers to `src/core/mcp`), and its README describes the behavior.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
error.rs  # Error type shared by every Tauri command.
lib.rs  # Cloudy Clip native side.
main.rs  # Starts the app; everything is in `lib.rs`.
automask/
  commands.rs  # Tauri commands of the automask module.
  decoded.rs  # What the mask decoder gives back for one frame, and its mask as 8-bit gray at any size.
  frames.rs  # Frames of a file as raw RGB, decoded and resized by FFmpeg in its own process.
  matte.rs  # Matte files, derived files of a media ([`crate::media::derived`]) that the media server streams: a range's raw results refined into a gray video (lum…
  mattes.rs  # Tauri commands that make matte files from raw results and preview one refined frame.
  memory.rs  # SAM's memory bank while a segment is tracked: which frames a tracked frame attends to, and at which time positions, as `SAM2Base._prepare_memory_cond…
  mod.rs  # Auto masks: SAM 2.1 (bundled under `resources/automask`, exported by `tools/automask/sam2.export.py`) run through ONNX Runtime.
  model.rs  # The bundled SAM 2.1 model: which device runs it, and its sessions, loaded the first time a working size is used and kept warm after.
  onnx.rs  # ONNX Runtime: one environment per process, with one thread pool every session shares, and opening a session on the CPU or the GPU; tensors in and out…
  outline.rs  # The outline of the object in a matte frame: its largest piece, traced with marching squares at 0.5, in 0..1 of the picture.
  pick.rs  # Picking a frame: its mask from the user's clicks.
  queue.rs  # The tracking queue: one segment at a time (its own turn, never the media encoder's), each with a cancel by segment name.
  raw.rs  # Raw results: per tracked segment, one file in the `masks` storage kind holding each frame's mask probability with SAM's scores.
  refine.rs  # Refining a mask's probability, in the matte's order: [`consistency`] over time, [`clean_up`] of specks and holes, [`edge_detail`] that follows the pi…
  sam.rs  # SAM 2.1 in four ONNX parts (`tools/automask/sam2.export.py`): the image encoder, the memory attention, the mask decoder and the memory encoder.
  segments.rs  # Tauri commands that track segments and read their raw results.
  still.rs  # One frame's mask as a PNG matte ([`Still`]), and one frame refined without Consistency ([`refined`]), for a still and for the live preview of the ref…
  track.rs  # Tracking a segment: SAM follows the object from the segment's clicked ends through every frame between them, keeping each frame's mask in the segment…
export/
  commands.rs  # Tauri commands of the export module.
  encoders.rs  # What the FFmpeg on this machine can write.
  frames.rs  # Loopback route that takes frames from the webview.
  job.rs  # One running FFmpeg.
  mixeffects.rs  # The effects of a track's or the master's chain as FFmpeg filters, with the parameters the preview's ports assume, so export matches them sample for s…
  mixgraph.rs  # The tree the sound is mixed in, as the preview's buses are: a track's clips are summed, the track's effects, pan and level (its volume line, when it…
  mixgraph_tests.rs  # The graph of a mix with no stems.
  mod.rs  # Export module: FFmpeg processes that turn frames and sound into a finished file.
  recipe.rs  # FFmpeg settings of an export: built from a structured spec, never from arguments the webview wrote.
  recipe_tests.rs  # The graph of segments under a mix that leaves them as they are.
  soundfilters.rs  # The FFmpeg filters of one clip's sound: tempo, pitch, equalizer, pan and keyed volume and pan.
  spec.rs  # The spec of an export as the frontend describes it: formats, sound segments, the mix and the stems, with the checks that refuse a request FFmpeg coul…
fonts/
  commands.rs  # Tauri commands of the fonts module.
  mod.rs  # Fonts module: the faces installed on the computer.
mcp/
  actors.rs  # Stable actor keys for connected MCP clients.
  bridge.rs  # Bridge between the native MCP server and the webview.
  commands.rs  # Tauri commands of the MCP module, called by the frontend bridge (`src/core/mcp`).
  mod.rs  # MCP module: the built-in MCP server that lets agents drive the editor.
  server.rs  # The built-in MCP server: Streamable HTTP on `127.0.0.1`, served with axum.
media/
  commands.rs  # Tauri commands of the media module.
  denoise.rs  # Noise reduction (`afftdn`), rendered to a FLAC of a file's sound: too heavy to run live, so the preview plays the file and export mixes from it.
  derived.rs  # Derived files: copies of a registered file that FFmpeg makes once and the media server then streams, such as a reversed copy.
  disks.rs  # The disks shown on the Media page.
  facts.rs  # What a file says about itself, for the Media page: codecs, audio format, timecode and date.
  image.rs  # Images: what the webview can't show gets a PNG, and animated files get their frames.
  levels.rs  # Levels clips: black and white video for measuring how the webview draws video levels.
  mod.rs  # Media module: file registration, editing proxies, and the loopback media server.
  peaks.rs  # Sound peaks of a file, for drawing: FFmpeg decodes the first sound stream to 8 kHz mono and each [`PER_PEAK`] samples become one byte, their loudest…
  proxy.rs  # Proxy media: light H.264/AAC copies of files the webview cannot decode well.
  registry.rs  # Allowlist of files the webview may stream.
  reversed.rs  # Reversed copies: a media element only plays forwards, so a clip that runs backwards plays a copy of its file that is backwards from start to end. - F…
  server.rs  # Loopback HTTP server that streams registered files to the webview, with Range support.
  stopper.rs  # The encoders (proxies, masters, derived files, image frames) running now, so quitting can stop them.
sound/
  analyses.rs  # The analyses running now: each an export job ([`Job::measure`]) measuring a whole mix ([`super::analyze`]) and what it has heard.
  analyze.rs  # A whole mix measured without playing it.
  beats.rs  # The beats of a file's sound, for snapping.
  commands.rs  # Tauri commands of the sound module.
  floor.rs  # The noise floor of a stretch of a file's sound, read by `astats`: what noise reduction's floor is set from.
  loudness.rs  # The integrated loudness of a part of a file's sound as the clip's own volume lets it be heard, for Match level.
  measures.rs  # What the sound analyses share: the registry of the jobs running now ([`Measures`]), the arguments that decode a part of a file's first sound stream t…
  microphone.rs  # The microphone, for recording on the Sound page.
  mod.rs  # Sound module: what the Sound page asks of FFmpeg itself, and recording.
  record.rs  # A voice recorded on the Sound page, written as a WAV file.
  silences.rs  # The silent stretches of a part of a file's sound, found by FFmpeg's `silencedetect`.
  stretches.rs  # Frames of one printer merged into problem stretches, as they come.
  fixtures/
    2 .txt files
storage/
  commands.rs  # Tauri commands of the storage module.
  config.rs  # The saved choice of folders (`storage.json`) and the probe that tells whether one works.
  mod.rs  # Where Cloudy Clip keeps its files: a cache place and a render place, each a folder the user can move.
  report.rs  # What the Storage section shows: both places, every kind with its size, previous folders.
  usage.rs  # How much each kind and folder holds, and the clear that never leaves a kind folder.
subtitle/
  mod.rs  # Subtitle module: reading and writing `.srt` / `.vtt` files.
tint/
  mod.rs  # Tint module: reading `.cube` LUT files.
webview/
  mod.rs  # Webview workarounds for WebKitGTK (Linux).
workspace/
  commands.rs  # Tauri commands of the workspace module.
  mod.rs  # Project files: reading and writing them anywhere on disk, and the list of recent projects.
```

<!-- file-tree:end -->
