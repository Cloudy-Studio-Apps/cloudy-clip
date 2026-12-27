# Cloudy Clip

An open-source video editor that stays simple, in the spirit of CapCut. It focuses on short-form video and also handles long edits. Agents are first-class: a built-in MCP server lets any agent edit the same live timeline you see, and its changes go into your undo history.

Built with Tauri v2 (Rust) and React, TypeScript, and Tailwind CSS.

## What v1 does

- Import video and audio files (Import button, or drop files on the window); pro formats get automatic editing proxies
- Multi-track timeline: add, move, trim, split, delete, mute/hide tracks, snapping, zoom, undo/redo
- Live preview with layered video tracks and 9:16, 16:9, and 1:1 formats
- A built-in MCP server exposing every one of those actions to agents

## Develop

Requirements: Node 20+, pnpm, Rust (stable), and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS. On Linux, install the GStreamer libav plugin (`gst-libav`) for H.264 playback. Install **FFmpeg** (`ffmpeg` and `ffprobe` on `PATH`, or set `CLOUDY_CLIP_FFMPEG_DIR`) to edit pro formats such as ProRes, APV, or 10-bit HEVC; Cloudy Clip makes lightweight editing proxies of them automatically.

```sh
pnpm install
pnpm tauri dev
```

Checks:

```sh
pnpm lint && pnpm test && pnpm build
cd src-tauri && cargo clippy --all-targets -- -D warnings && cargo test
```

## Release builds

| Command              | Builds                                          | Output                                                    |
| -------------------- | ----------------------------------------------- | --------------------------------------------------------- |
| `pnpm release:linux` | The `.deb`, `.rpm` and AppImage                 | `src-tauri/target/release/bundle/`                        |
| `pnpm release:arch`  | A pacman package with the desktop entry         | `packaging/arch/`                                         |
| `pnpm release:mac`   | A universal `.app` and `.dmg`, run **on macOS** | `src-tauri/target/universal-apple-darwin/release/bundle/` |

The macOS app can't be cross-built from Linux or Windows: build it on a Mac (with the Xcode Command Line Tools and `rustup target add aarch64-apple-darwin x86_64-apple-darwin`), or let the release workflow build it on GitHub's macOS runner. It's signed ad hoc (`bundle.macOS.signingIdentity: "-"` in `tauri.conf.json`), which Apple Silicon needs to run it at all; it isn't notarized, so a copy opened from the `.dmg` makes Gatekeeper ask before its first launch (allow it in **System Settings › Privacy & Security › Open Anyway**, or run `xattr -dr com.apple.quarantine "/Applications/Cloudy Clip.app"`). Copies the Cloudy Launcher installs don't ask. Like on Linux, Cloudy Clip uses the system's `ffmpeg` and `ffprobe` (`brew install ffmpeg`).

### Publishing a release

Releases are built by GitHub Actions ([`.github/workflows/release.yml`](.github/workflows/release.yml)) when a version tag is pushed:

```sh
pnpm release:tag 0.2.0   # writes the version, commits "Release v0.2.0", tags v0.2.0 and pushes
```

The workflow builds the Windows installer, a universal macOS `.dmg` and app archive, the `.deb`, the `.rpm`, the AppImage and the Arch package into a draft release, signs the installers and publishes it once every build passed. The Cloudy Launcher then offers the update. If a build fails, the draft stays unpublished: re-run the failed job and the release is published when it passes.

The installers are signed with the `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` organization secrets, the one key every Cloudy app uses: the launcher refuses an installer whose `.sig` doesn't match it. The workflow stops at its first step if they aren't available to the repository.

## Connect an agent

With the app running:

```sh
claude mcp add --transport http cloudy-clip http://127.0.0.1:7420/mcp
```

Then ask, for example: "import ~/Videos/clip.mp4, put it on the timeline and split it at 3 seconds." Tools include `project_get_state`, `media_import`, `timeline_add_clip`, `timeline_split`, `preview_capture_frame`, and `history_undo`. The server only listens on `127.0.0.1`. Set `CLOUDY_CLIP_MCP_PORT` to change the port.

## Architecture

See [docs/architecture.md](docs/architecture.md). Each module documents its commands and tools in its own `README.md` under `src/modules/`, with a tree of what each file holds.

## Not yet

Left from the 0.1.0 checklist:

- FFmpeg bundled, or a setup screen on first launch when it's missing
- A clear message when `gst-libav` is missing on Linux
- A one-click "fill frame", for 16:9 footage in 9:16
- A list of the keyboard shortcuts inside the app
- A log file testers can send, and a "report a problem" link

## Keyboard shortcuts

| Key                   | Action                                                        |
| --------------------- | ------------------------------------------------------------- |
| Space                 | Play / pause                                                  |
| S                     | Split at playhead (selected clips, or all under the playhead) |
| Delete / Backspace    | Delete selected clips                                         |
| Ctrl+Z / Ctrl+Shift+Z | Undo / redo                                                   |
| Home                  | Go to start                                                   |
| Ctrl + wheel          | Zoom the timeline                                             |

## License

Copyright © 2026 DarkRedgm.

Cloudy Clip is free software, licensed under the [GNU Affero General Public License v3.0](LICENSE). You may use, study, change and share it. If you distribute a modified version, or run one as a service others use over a network, you must publish its source under the same license.

### Third-party content

- Emoji stickers: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji), © Microsoft Corporation, licensed under the [MIT License](src/modules/sticker/packs/fluent/LICENSE).
- The [Inter](https://rsms.me/inter/) typeface by Rasmus Andersson and [JetBrains Mono](https://www.jetbrains.com/lp/mono/), licensed under the [SIL Open Font License 1.1](https://openfontlicense.org).
- Icons from [Lucide](https://lucide.dev) (ISC).
- Other dependencies keep their own licenses, listed in `package.json` and `src-tauri/Cargo.toml`.
