# audio

How a clip sounds: volume, pan, fades, equalizer and pitch, in preview and in export. The value is `Clip.sound` in `project`, since core modules read it; this module owns the commands, tools and the inspector's Audio tab.

- **Tier:** feature
- **Requires:** `project`, `animation` (`keyTargets`), `inspector`, `preview`, `timeline` (the clip menu), `keyframe` (volume and pan keys)
- **Contributes:** Reset sound in a clip's menu (`audio.menu.ts`, the action and the entry with `scopes: ["all", "sound"]`, so it shows on a sound-only timeline); `inspectorSections` on tab `audio`: Volume, Pan, Fades, Pitch, Equalizer. The inspector's own Sound section (track, mute) stays below them. `animation`'s `keyTargets`: `audio.keys` (`audio.keys.ts`). A `clipActions` badge `audio.fades` with `scopes: ["all", "sound"]` (`ui/FadeHandles`): on clips of audio tracks, the slope of each fade (the equal-power curve, `logic/fade.ts`) and a handle at the end of each. Dragging it writes the slope with `style` only (`ui/fade.gesture.ts`); the release is one `audio.setSound` with `fadeIn` or `fadeOut`, kept within the clip. A release without movement, or Escape, sends nothing. Handles show on a selected clip and on hover, and stay inside the clip when a fade is its whole length; where the two meet, they sit side by side around their middle, and on a clip narrower than two handles each gets half (`handleBoxes`, `logic/fade.ts`; a drag places both with `style`). A `clipActions` badge `audio.gainBadge` with `scopes: ["sound"]` (`ui/GainBadge.tsx`): the clip's volume at its top right (`+2.0 dB`, `project`'s `formatDb`) in `--mark` on `--surface`, while `sound.volumeDb` reads other than `0.0` and has no keys; nothing otherwise. It steps aside while the clip is selected or hovered, when the fade handles and `keyframe`'s toggle use that corner. Read only.
- **Points it owns:** —
- **API:** none. Exports `EqEditor` and `SoundRow` for other modules' sound controls
- **Files:**
  - `audio.commands.ts`: the commands below. `logic/eq.ts`: `eqResponse`, the curve the graph draws, from the formulas `BiquadFilterNode` uses.
  - `ui/`: `FadeHandles`, `Fade` with `fade.gesture.ts` (`startFadeGesture` and `draggedFade` are exported for a page's own fade tool: the Sound page's Fade), `AudioSections`, `EqSection` (the inspector's section over `EqEditor`), `EqEditor` (`{ eq, disabled, onInput, onCommit }`: `EqGraph` with `eq.gesture.ts` and an `EqBandRow` per band, value in and callbacks out, exported so the Sound page's EQ effect draws the same editor), `SoundRow` (exported too), `sound.edit.hook.ts` (drag steps go to the preview through `previewProps`, the release is one `audio.setSound`).
  - Sound itself: `preview/engine/engine.soundchain.ts` (pitch, six biquads, pan, level, per element, into its track's bus; see `preview/README.md`) and `export/logic/mixdown.ts` with `src-tauri/src/export/recipe.rs` (the same chain as FFmpeg filters, in the same order).
- **Invariants:** a value equal to the default is never stored, so an untouched clip has no `sound` and sounds exactly as it did. Linked clips: the sound clip takes the change.

| Command            | MCP tool            | Notes                                                                           |
| ------------------ | ------------------- | ------------------------------------------------------------------------------- |
| `audio.setSound`   | `audio_set_sound`   | Fades stay within the clip. `audio.no_sound`, `audio.animated`                  |
| `audio.resetSound` | `audio_reset_sound` | All of it, or one `section`; drops the keys of what it resets. `audio.no_sound` |

Keys: `sound.volumeDb` (-60 to 12) and `sound.pan` (-1 to 1) can be keyed on clips of audio tracks (`keyframe_set`, or the diamond at the end of the Volume and Pan rows). Their first key is linear, so a fade is even (`firstEase`). Keys sit on the sound clip only, as `Clip.animation`; `soundOf` fills in what an animated clip's partial `sound` lacks, and the engine reads it from the clip `resolveFrame` already animated. While a value has keys, its row shows the value at the playhead, releasing the slider sets a key there (`keyframe.set`), and `audio.setSound` with that value fails with `audio.animated` before writing. A live drag still goes through `previewProps` and wins over the keys. Export turns them into envelopes (`export` module). A composition placed in a track (`compositionRef`) offers no keys, since export mixes it from its inner clips and the two would disagree.

A clip at its defaults has no `sound` and adds no filter to an export. In the preview every sound element goes through Web Audio, defaults or not, so the track buses and meters hear it; a clip at its defaults leaves its chain flat. An element takes one `MediaElementSource`, ever, so once attached it stays attached and is driven at unity. A placed composition takes volume and fades on top of its clips; Pan, Pitch and Equalizer are per file and don't show for it.

Pitch costs about 125 ms through the worklet on WebKitGTK, which pitched sound runs ahead of the clock to cover. Windows (WebView2) hasn't been checked. See `docs/checks/audio-preview.md`.

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
audio.commands.ts  # setSound: Changes how clips sound. Also resetSound, audioCommands.
audio.keys.ts  # Volume and pan of clips on audio tracks (not placed compositions), as keyable fields.
audio.mcp.ts  # Agents change sound with the same commands as the user.
audio.menu.ts  # Reset sound in a clip's menu, for clips whose sound was changed.
audio.module.ts  # How a clip sounds: commands, tools and the inspector's Audio tab.
audio.ref.ts  # Handle of the audio module: pass it to `require` / `useModule`.
audio.types.ts  # Types: AudioApi, SoundSection, KeyedSound, FadeEdge, FadeGestureOptions, FadeBox, FadeBoxes.
index.ts  # What this folder exports.
logic/
  eq.ts  # What the bands that are on do to a frequency together, in dB.
  fade.ts  # FADE_CURVE: The edge of a fade-in as a unit square (x along the fade, y down from the top of the clip): the equal-power level the preview and the export use, `1… Also FADE_LINE, FADE_AREA, draggedFade, handleBoxes.
ui/
  AudioSections.tsx  # VolumeSection: Volume of the clip, in dB. Also PanSection, FadesSection, PitchSection.
  EqBandRow.tsx  # One band: on or off, its shape (a click moves to the next), its frequency and gain.
  EqEditor.tsx  # The equalizer's graph and a row per band, value in and callbacks out: the inspector's Equalizer section and the Sound page's EQ effect draw the same…
  EqGraph.tsx  # The equalizer's curve with its six numbered points.
  EqSection.tsx  # Six bands on a graph, with a row for each.
  Fade.tsx  # One fade of a clip: its slope and the handle that drags it.
  FadeHandles.tsx  # Over a clip of an audio track: the slope of each fade and a handle at the end of it to drag it.
  GainBadge.tsx  # A clip's gain at its top right ("+2.0 dB") on the Sound timeline, in red pencil: shown while its volume reads other than 0.0 dB and has no keys (a ke…
  SoundRow.tsx  # One value of a clip's sound: a slider with a reset arrow.
  eq.gesture.ts  # Follows a point of the graph: every move as a band, the release as one.
  fade.gesture.ts  # Drags a fade handle.
  index.ts  # What this folder exports.
  sections.ts  # The Audio tab, above the track and mute of the inspector's own Sound section.
  sound.edit.hook.ts  # Changes to a clip's sound: drag steps reach the preview only, the release is one command.
```

<!-- file-tree:end -->
