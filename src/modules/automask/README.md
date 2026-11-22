# automask

Auto masks: a mask that follows an object you click on. This part holds the module, its state, the
native service and the Settings section; the commands and tools are here; the job queue, picking, the matte and the tab come in later parts.
The model (SAM 2.1 small) runs in `src-tauri/src/automask`.

- **Tier:** feature
- **Requires:** `project` (the document, `AutoPrompt`, `sourceTimeAt`), `mask` (the points its later parts fill), `media` (matte files stream as derived files; `pictureMeta` and `animation` for the commands), `settings` (`settingsSections`)
- **Contributes:** Settings section `automask.settings` (`settingsSections`, order 30, `ui/AutoSettings.tsx`): Run on (Auto / GPU / CPU, the choice goes to `automask_set_device`, GPU does nothing where `automask_device_info` says it can't run and says why), Default quality (Faster / Better, with the time a 10-second 1080p clip takes here: about 2 minutes Faster, 11 minutes Better), Tracked masks on disk (`automask_storage`, Clear asks in place, then `automask_clear`), Models and licenses (`LICENSE-SAM2` and `LICENSE-ONNXRUNTIME` in `resources/automask`)
- **Points it owns:** —
- **API** (`useModule(automaskRef)`): `status` (`AutomaskStatus`: a `MaskJobState` per `${clipId}/${maskId}`), `settings` (`AutomaskSettings`, saved under `automask.settings`: `device`, `defaultQuality`), `ui` (`AutomaskUi`: `picking`, `view`, `tool`, `follow`, `live`), `service` (`AutomaskService`)
- **Files:**
  - `automask.service.ts`: `createAutomaskService()`, the one place `invoke` is used: `deviceInfo`, `setDevice`, `frame`, `track` (a `Channel` of `TrackEvent`), `cancel`, `scores`, `rawFrame`, `makeMatte` (a `Channel` of progress), `makeStill`, `refineFrame`, `storage`, `clear`, and `listenToNotices` (`automask://notice`, shown with `notify("info", …)`).
  - `automask.store.ts`: the three state factories. `automask.types.ts`: every type. `ui/`: the Settings section.
- **Not yet:** the job queue (`automask.cancel`), picking, the matte, the Mask tab tools and row actions, outlines.

## Commands and tools

Clicks and boxes come in as output px (from the frame's top-left) and are stored as 0..1 of the file's picture, at the file's time snapped to its frame grid (`logic/frames.ts`, `automask.prompt.ts`; a still is always at 0). All checks run before anything is written; each command is one undo step. Failures: `automask.clip_not_found`, `automask.not_found` (no such mask, or not an auto one), `automask.not_media` (sound, no file, animated image), `automask.off_picture`, `automask.last_prompt`, `automask.not_still`, `automask.invalid`.

| Command               | Tool                   | Input                                                                                                                                                    | Result                                                                                  |
| --------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `automask.add`        | `automask_add`         | `clipId`, `at` (timeline), `points`, `box?`, `name?` ("Auto N"), `quality?` (the setting)                                                                | `{ maskId }`                                                                            |
| `automask.setPrompt`  | `automask_set_prompt`  | `clipId`, `maskId`, `at`, `points`, `box?`: replaces, inserts or (nothing given) removes that frame's clicks                                             | `{}`                                                                                    |
| `automask.setOptions` | `automask_set_options` | `clipId`, `maskId`, `quality?`, `refine?` (any of consistency, cleanup, edge; 0..100)                                                                    | `{}`                                                                                    |
| `automask.track`      | `automask_track`       | `clipId`, `maskId`, `from?`, `to?` (file time): widens `range`, never shrinks; cut to the part of the file the clip plays; neither given means all of it | `{ range }`                                                                             |
| (read)                | `automask_status`      | none                                                                                                                                                     | every auto mask: state, progress, error, range, problem spans in file and timeline time |
