# 3D: the webview check (stage 0)

What clips in space, and later 3D models, can count on in the webviews. How a card is drawn:
`src/modules/preview/README.md`. The design: `docs/superpowers/specs/2026-12-31-3d-space-design.md`.

## Decisions

- **Cards hold 30 frames a second at the size the preview has in the editor.** The live preview draws at its size on
  screen, never the full format, and a 16:9 frame there is about 900 × 510 on a 1080p screen.
- **Four moving cards on a preview at full 1080p don't** (43 ms). The cost is the pictures painted at twice their
  size (`previewConfig.card.most`) so the near side stays sharp. With `most` at 1 the same four take 26 ms: lower it
  while playing if a full-screen preview needs it. Captures and exports have no such limit.
- **Models can't be drawn in a worker on WebKitGTK as it is:** `OffscreenCanvas` gives no WebGL2 context there. This
  goes back to the owner before stage 4 is planned.

## Linux (WebKitGTK)

WebKitGTK 2.54.6, GStreamer 1.28.10, NVIDIA driver 620.85.02, Mesa 26.3.3, Wayland. Measured 2026-12-31 in WebKitGTK's
`MiniBrowser`, with the app's own drawing code on a throwaway page and the app open beside it. No GPU error in the
kernel log.

Each card is 1920 × 1080 and turns the whole time. "Two still" are pictures kept on the GPU; the other two play video.

| Frame time, median / p95                | Result                             |
| --------------------------------------- | ---------------------------------- |
| 4 cards, two still, preview 907 × 510   | 21 / 24 ms                         |
| 4 cards, all painted, preview 907 × 510 | 25 / 27 ms                         |
| 4 cards, two still, preview 1440 × 810  | 30 / 40 ms                         |
| 4 cards, two still, preview 1920 × 1080 | 43 / 58 ms; with `most` 1, 26 / 28 |
| 4 cards, all painted, 1920 × 1080       | 63 / 79 ms                         |
| 2 cards, 1920 × 1080                    | 31 / 37 ms                         |
| 1 card, 1920 × 1080                     | 20 / 21 ms                         |

| Check                                          | Result                                                                              |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| Colors, direction, soft edges                  | right: 25 of 25 points, upright, not mirrored, no dark fringe                       |
| Sharpness at turn 60 and at a quarter size     | text reads clean; a 1 px checkerboard goes to even gray with faint moiré at turn 60 |
| WebGL2 in a worker inside a sandboxed frame    | **no:** `getContext("webgl2")` on an `OffscreenCanvas` is null                      |
| That worker reaching the internet or localhost | refused, 8 of 8; the local server's log stayed empty                                |
| A worker that loops forever                    | stopped; the page went on drawing, worst gap 18 ms                                  |
| `.fbx`, `.obj`, `.glb` in that worker          | not known: Three.js needs the WebGL2 context above                                  |

## Windows (WebView2)

Pending: the owner opens the page in Edge.
