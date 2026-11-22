# automask

Auto masks: a mask that follows an object you click on. This part holds the module, its state, the
native service and the Settings section; picking, tracking, the matte and the tab come in later parts.
The model (SAM 2.1 small) runs in `src-tauri/src/automask`.

- **Tier:** feature
- **Requires:** `project` (`AutoQuality`), `mask` (the points its later parts fill), `media` (matte files stream as derived files), `settings` (`settingsSections`)
- **Contributes:** Settings section `automask.settings` (`settingsSections`, order 30, `ui/AutoSettings.tsx`): Run on (Auto / GPU / CPU, the choice goes to `automask_set_device`, GPU does nothing where `automask_device_info` says it can't run and says why), Default quality (Faster / Better, with the time a 10-second 1080p clip takes here: about 2 minutes Faster, 11 minutes Better), Tracked masks on disk (`automask_storage`, Clear asks in place, then `automask_clear`), Models and licenses (`LICENSE-SAM2` and `LICENSE-ONNXRUNTIME` in `resources/automask`)
- **Points it owns:** —
- **API** (`useModule(automaskRef)`): `status` (`AutomaskStatus`: a `MaskJobState` per `${clipId}/${maskId}`), `settings` (`AutomaskSettings`, saved under `automask.settings`: `device`, `defaultQuality`), `ui` (`AutomaskUi`: `picking`, `view`, `tool`, `follow`, `live`), `service` (`AutomaskService`)
- **Files:**
  - `automask.service.ts`: `createAutomaskService()`, the one place `invoke` is used: `deviceInfo`, `setDevice`, `frame`, `track` (a `Channel` of `TrackEvent`), `cancel`, `scores`, `rawFrame`, `makeMatte` (a `Channel` of progress), `makeStill`, `refineFrame`, `storage`, `clear`, and `listenToNotices` (`automask://notice`, shown with `notify("info", …)`).
  - `automask.store.ts`: the three state factories. `automask.types.ts`: every type. `ui/`: the Settings section.
- **Not yet:** picking, tracking, the matte, the Mask tab tools and row actions, outlines.

No commands or MCP tools yet.
