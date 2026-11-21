# Auto mask spike: SAM 2.1 from Rust with ort

Date: 2026-11-21. Status: spike done, **gate: FAIL at the spec's fixed 1024 input, PASS at a 512
input**. Throwaway code; this report is the only thing kept. Serves
[the auto mask design](2026-11-21-auto-mask-design.md) (Stage 0).

## Verdict

| Bar (spec)                                    | At 1024 input (as specified) | At 512 input             |
| --------------------------------------------- | ---------------------------- | ------------------------ |
| A click's mask in under 1 s on the CPU (tiny) | **FAIL**: 1.11 to 1.38 s     | **PASS**: 0.19 to 0.22 s |
| Tracking at 2 fps or more at 1080p (tiny)     | **FAIL**: 0.42 to 0.47 fps   | **PASS**: 2.9 to 3.2 fps |
| Follows a person and an object                | **PASS**                     | **PASS**                 |
| Two-ended segments work                       | **PASS**                     | **PASS**                 |

The loop works and is correct: the Rust/ONNX pipeline matches PyTorch's own `SAM2VideoPredictor`
(mask IoU 0.985 mean, 0.962 min, over 21 frames). Speed at 1024 is the problem: the image encoder
alone takes about 1.1 s a frame on this CPU and the memory attention another 1 s. Both scale with
the input area, so a 512 input is about 6x faster. A 512 mask agrees with the 1024 one at IoU 0.956
to 0.975 (masks at 128x128 instead of 256x256 before upscaling).

**Owner decision needed (Step 7):** keep 1024 and change the bar, or take the spec's own fallback,
"a smaller input": 512 for tracking. A middle road (show the click's mask at 1024, 1.2 s, and track
at 512) is possible since the parts are separate files, but the tracked segment still needs the
clicked frame encoded at 512 for its memory, the Picking preview would differ slightly from the
tracked result, and it ships two sets of graphs. This report gives the numbers Task 2 to 4 need at
both sizes.

**Machine and caveat.** AMD Ryzen 7 5800X (8 cores, 16 threads, AVX2, no AVX-512 or VNNI), 15 GB
RAM, CachyOS, CPU only. Other processes were loading the machine during every run (load average 7
to 18 from niced background jobs), so all timings are pessimistic; an idle machine should be
somewhat faster. The relative numbers (1024 vs 512, fused vs plain) hold.

## Export recipe

- SAM 2: `github.com/facebookresearch/sam2` at `2b90b9f5ceec907a1c18123530e92e794ad901a4`
  (2024-12-15), configs `configs/sam2.1/sam2.1_hiera_t.yaml` and `..._s.yaml`, checkpoints
  `sam2.1_hiera_tiny.pt` and `sam2.1_hiera_small.pt` (dl.fbaipublicfiles.com, `092824/`).
- Python venv (uv, system Python 3.14.10): `torch==2.15.0+cpu` from download.pytorch.org/whl/cpu
  (with numpy, pillow, iopath, tqdm from the same index). From PyPI, because the exporter and SAM 2's
  model builder need them and the PyTorch index has neither: `onnx==1.23.2` and `hydra-core==1.3.8`
  (with omegaconf, antlr4, protobuf, pyyaml, ml_dtypes). Nothing system-wide.
- Exporter: the TorchScript exporter (`torch.onnx.export(..., dynamo=False)`), **opset 17** plus the
  `com.microsoft` domain for one op (below). The dynamo exporter would need `onnxscript` too.
- Script: our own `sam2.export.py` (to become `tools/automask/sam2.export.py` in Task 2). It builds
  the video predictor through SAM 2's `build_sam2_video_predictor` (so the predictor's overrides
  apply: dynamic multimask via stability 0.05/0.98, binarized memory masks for clicked frames) and
  wraps four parts. All the predictor's list logic (which memories, which pointers, their time
  positions) is left to Rust, so every graph has static shapes except the memory bank's length.

```sh
python -I sam2.export.py --sam2 <sam2 repo> --size tiny  --ckpt sam2.1_hiera_tiny.pt  --out <dir> --image-size 512
python -I sam2.export.py --sam2 <sam2 repo> --size small --ckpt sam2.1_hiera_small.pt --out <dir> --image-size 512
# --image-size defaults to 1024 (as trained); --no-fused exports plain MatMul+Softmax attention
```

Export takes about 5 s per model on CPU. Files are named `sam2.1_<size>[_<image size>].<part>.onnx`.

**Two rewrites the export needed** (SAM 2's code doesn't export as is):

- RoPE in the memory attention uses complex tensors (`view_as_complex`), which ONNX lacks. The
  wrapper reimplements the attention layers with the same weights: the rotation as real cos/sin
  pairs, applied per memory frame by reshaping `[N*F*F, d]` to `[N, F*F, d]` (no repeat of the
  frequencies, no slicing by a traced count), and the keys of spatial memories and object pointers
  projected separately (pointers get no RoPE, as in SAM 2's `num_k_exclude_rope`).
- **Fused attention.** Plain ONNX attention materializes a 4096 x 28,700 score matrix per layer
  (7 memory frames at 1024). Exported instead as `com.microsoft.MultiHeadAttention` (one head, via
  an autograd Function with a `symbolic`), the memory attention went from 1.7 s to 1.0 s a frame at
  1024 and peak RAM from 3.4 GB to 1.95 GB, with identical masks. The graph then needs ONNX
  Runtime (fine: we ship it). Only the memory attention uses it; the encoder's attention could too
  (Softmax, MatMul and Transpose are about 30% of its time), not tried.

## The four parts

`S` is the input side (1024 or 512), `F = S/16` (64 or 32). All tensors f32 unless noted; batch 1.

| Part               | Inputs                                                                                                                                                                        | Outputs                                                                                                       |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `image_encoder`    | `image [1,3,S,S]`                                                                                                                                                             | `pix_feat_nomem [1,256,F,F]`, `vision_feat [1,256,F,F]`, `high_res_0 [1,32,4F,4F]`, `high_res_1 [1,64,2F,2F]` |
| `memory_attention` | `vision_feat [1,256,F,F]`, `mem_feats [N,64,F,F]`, `mem_tpos [N]` i64, `obj_ptrs [M,256]`, `obj_tpos [M]` (N, M dynamic)                                                      | `pix_feat [1,256,F,F]`                                                                                        |
| `mask_decoder`     | `pix_feat [1,256,F,F]`, `high_res_0`, `high_res_1`, `point_coords [1,P,2]`, `point_labels [1,P]` (P dynamic), `mask_input [1,1,4F,4F]`, `has_mask_input [1]`, `multimask [1]` | `mask [1,1,4F,4F]` (logits), `iou [1,1]`, `obj_score [1,1]` (logit), `obj_ptr [1,256]`                        |
| `memory_encoder`   | `vision_feat [1,256,F,F]`, `mask [1,1,4F,4F]` (logits), `obj_score [1,1]`, `from_points [1]`                                                                                  | `maskmem [1,64,F,F]`                                                                                          |

- `image_encoder` already applies the decoder's `conv_s0`/`conv_s1` to the high-res levels, and
  `pix_feat_nomem` is `vision_feat + no_mem_embed` (the decoder input for a clicked frame).
- `memory_attention` bakes the constant sine encodings (image and memory) and adds
  `maskmem_tpos_enc[mem_tpos]` and the object pointers' projected 1-D sine encoding itself.
- `mask_decoder` is prompt encoder + SAM mask decoder + object pointer head. It appends the padding
  point and the +0.5 pixel shift itself. `multimask = 1` picks the best of masks 1 to 3 by predicted
  IoU (and that token's pointer); `0` takes mask 0, falling back to the best of 1 to 3 when its
  stability is under 0.98. When `obj_score <= 0` the mask is set to -1024 and the pointer to
  `no_obj_ptr`, as SAM 2 does. `mask_input`/`has_mask_input` carry a previous mask for re-clicks on
  the same frame (clamped to -32..32); unused in the spike (0 and zeros).
- `memory_encoder` upsamples the mask to `S`, then `from_points = 1` binarizes it (clicked frames),
  `0` takes its sigmoid (tracked frames); scale 20, bias -10; adds `no_obj_embed_spatial` when the
  object is absent.

Sizes (MB, fp32, same with or without the fused op):

| Model       | image_encoder | memory_attention | mask_decoder | memory_encoder | Total |
| ----------- | ------------- | ---------------- | ------------ | -------------- | ----- |
| tiny, 1024  | 109.4         | 33.3             | 22.0         | 5.6            | 170.3 |
| small, 1024 | 137.9         | 33.3             | 22.0         | 5.6            | 198.8 |
| tiny, 512   | 109.4         | 26.2             | 18.8         | 5.6            | 160.0 |
| small, 512  | 137.9         | 26.2             | 18.8         | 5.6            | 188.5 |

The memory attention and decoder shrink at 512 only by their baked constants; weights are the same.
Both models at one size: about 350 MB in Git LFS.

## The loop in Rust

**Preprocessing.** The whole frame is squashed to `S x S` (no letterbox, as SAM 2's loader does),
RGB, `/255`, minus mean `(0.485, 0.456, 0.406)`, divided by std `(0.229, 0.224, 0.225)`, NCHW. The
spike lets FFmpeg do decode and resize in one go: `-vf scale=S:S:flags=bicubic -f rawvideo -pix_fmt
rgb24` piped to stdout (decoding 1080p this way costs 1 to 8 ms a frame in the tracking loop; FFmpeg
runs ahead in its own process). Click coordinates map as `x * S / W`, `y * S / H`; labels `1`
(positive), `0` (negative).

**A clicked frame** (Picking, and each conditioning end of a segment): encoder, then decoder on
`pix_feat_nomem` with the clicks (`multimask = 1` for one click, `0` for two or more), then memory
encoder with `from_points = 1`. A clicked frame never uses memory: SAM 2 treats a frame not yet
tracked as an initial conditioning frame. Treating every clicked frame that way keeps a click's mask
a function of the frame and its clicks only, which is what the spec's segment names need (a
correction re-tracks the segments touching that frame; nothing depends on what was tracked before).

**A tracked frame:** encoder, memory attention with the bank, decoder on its `pix_feat` with no
points (one padding point `(0,0)` label `-1`) and `multimask = 1`, memory encoder with
`from_points = 0`. The frame's `(maskmem, obj_ptr)` goes in the bank.

**The bank** (as `SAM2Base._prepare_memory_conditioned_features`, `num_maskmem = 7`,
`max_obj_ptrs_in_encoder = 16`, stride 1, `max_cond_frames_in_attn = -1`). For frame `f` tracked in
direction `dir` (+1 forward, -1 backward):

- spatial memories: every conditioning frame of the segment with `mem_tpos = 6`, then for
  `t_rel = 1..6` the tracked frame `f - dir * t_rel` if present, with `mem_tpos = t_rel - 1`;
- object pointers: the conditioning frames on the already-tracked side (`t <= f` forward, `t >= f`
  backward) with `obj_tpos = (f - t) * dir / D`, then for `d = 1..15` the tracked frame
  `f - dir * d` (stop at the segment's bounds) with `obj_tpos = d / D`, where
  `D = min(segment length, 16) - 1`. (SAM 2 uses the video's length; per segment is what a segment
  knows. Usually 15 either way.)
- keep tracked frames within 16 of `f`; drop the rest.

One memory entry is `64 x F x F` f32 (1 MB at 1024, 256 KB at 512) plus 256 floats.

**A segment tracked from both clicked ends** (spec: between two clicked frames A < B): both are
conditioning frames in the bank from the start (both spatial memories at `mem_tpos = 6`), then one
pass forward over A+1 .. B-1. Only A's pointer is used (B is in the future), exactly what SAM 2's
predictor does after clicks on two frames and `propagate_in_video` from A. Tested on the man in the
person clip (frames 50 to 125) and on a seal across a hard cut (below). An outer segment is the same
with one conditioning frame: forward from the last click, or backward (`dir = -1`) to the first.

**Masks out:** the decoder's `mask` is the low-res logit map (`S/4` square: 256 at 1024, 128 at 512);
`> 0` is the object, `sigmoid` its probability (the raw result the spec keeps). Upscale bilinear
(SAM 2 interpolates the logits, `align_corners = false`) to the source size. SAM 2's
`fill_hole_area = 8` post-process was skipped (the predictor itself skips it on CPU); the spec's own
Clean up covers it.

## Timings

Release build, ORT 1.31.0 (static), 16 intra-op threads (4 and 8 made the encoder no faster), fused
memory attention unless noted. Tracking fps include decoding the 1080p source.

**A click** (1080p source frame; three rounds, decoder-only is the median of five):

| Model       | Encoder + decoder | Decoder only (later clicks) | Peak RAM |
| ----------- | ----------------- | --------------------------- | -------- |
| tiny, 1024  | 1.11 to 1.38 s    | 20 to 24 ms                 | 1.57 GB  |
| small, 1024 | 1.43 to 1.65 s    | 20 to 26 ms                 | 1.60 GB  |
| tiny, 512   | 0.19 to 0.22 s    | 5 to 6 ms                   | 0.45 GB  |
| small, 512  | 0.22 to 0.24 s    | 5 ms                        | 0.48 GB  |

The decoder alone is far under the bar at any size, so the spec's per-frame embedding cache
(`automask_frame`) makes later clicks on a frame instant either way.

**Tracking, 1080p person clip** (per frame: encoder / memory attention / decoder / memory encoder):

| Model                  | Frames | fps      | Per frame (ms)        | Peak RAM |
| ---------------------- | ------ | -------- | --------------------- | -------- |
| tiny, 1024, plain attn | 100\*  | 0.32     | 1390 / 1681 / 35 / 50 | 3.37 GB  |
| tiny, 1024             | 60     | 0.47     | 1092 / 980 / 23 / 48  | 1.96 GB  |
| tiny, 1024, two-ended  | 74     | 0.42     | 1168 / 1165 / 25 / 41 | 1.94 GB  |
| small, 1024            | 30     | 0.44     | 1269 / 940 / 23 / 38  | 1.99 GB  |
| tiny, 512              | 249    | **2.94** | 212 / 107 / 8 / 12    | 0.54 GB  |
| tiny, 512, two-ended   | 74     | 3.08     | 192 / 111 / 7 / 11    | 0.55 GB  |
| small, 512             | 249    | 2.76     | 242 / 100 / 7 / 11    | 0.58 GB  |

\* the 720p seal clip; plain attention was measured only there.

Session loading: 0.4 to 1.1 s for the four parts (do it once, keep warm, as the spec says).
PyTorch's own predictor on the same CPU ran about 2 s a frame at 1024 (21 seal frames in 44 s), so
ORT with the fused op is on par with it, not behind.

## Problem frames: object score, predicted IoU, area

Per-frame observations (object score is the decoder's logit; IoU its predicted IoU; area change is
`|a - a_prev| / a_prev` on the mask at SAM's output size):

- **Good tracking** (seal before the cut, the woman, the man; both sizes): object score 6 to 10,
  IoU 0.93 to 0.99. Area changes up to 0.17 (seal, 1024) and 0.27 (the man turning fast, 512).
- **Object leaves the picture** (the woman walks out at frame ~184 and back in at ~210): IoU drops
  to 0.77 to 0.87 and area changes jump to 0.5 to 0.8 while she exits, then the **object score
  goes negative** (frames 189, 192 to 208) and the mask is empty: lost, correctly. She is found
  again when she comes back (score back to 7 to 9 by frame 241) with no new click.
- **Hard cut** (seal clip, frame 76 cuts to another shot of the plaza): at 1024, IoU 0.67 at the
  cut and 0.05 to 0.45 for 20 frames after (stuck on a wrong seal, object score still positive at
  1.3 to 3.8). At 512, IoU 0.69 at the cut, then the tracker latches onto another seal with IoU
  0.85 to 0.95 and score 4 to 6: **a confidently wrong object is not flagged after the first
  frame.** The cut frame itself is flagged by both measures, which is what brings the user there;
  one click on the right seal after the cut fixes the segment (two-ended, below).
- **Object score never goes negative on a wrong object**; it only drops (9 to 1.3 to 4). It is the
  right signal for "gone", not for "wrong".

**Chosen thresholds:**

- `lost`: `obj_score <= 0` (logit), as SAM 2 decides (the decoder already empties the mask).
- `WEAK_IOU = 0.8` (spec default 0.7). 0.7 only just catches the cut frame (0.67 and 0.69) and
  misses wrong frames after it at 0.70 (1024); no good frame on these clips was under 0.92 except frames where the object
  was really leaving or after a cut, which deserve a look.
- `AREA_JUMP = 0.35` (spec default, kept). Legitimate fast motion reached 0.27; cuts and exits gave
  0.46 to 0.83. Lower would flag fast motion. Skip the area test when the previous mask is tiny
  (under 0.2% of the picture): a re-entering object goes 0.03% to 0.08% (a "jump" of 1.6).

## What was followed

- **Object:** a white seal in the prototype footage clip (`Focas saltando por el mundo.mp4`,
  1280x720, the plaza of `plaza.jpg`), 75 frames until a cut. Followed through rolling and turning;
  the single click on `plaza.jpg` gives a clean whole-seal mask, flippers included.
- **Person:** a woman in a 10 s 1080p clip (two people moving at night, hand over face, turning,
  leaving and re-entering the frame); the man in the same clip from two clicked ends. Hair and
  shoulders follow; the man isn't taken in; the hand over her face at frame 0 is part of her.
- **Two-ended:** man, frames 50 to 125, clicks on both ends: works, masks agree with forward-only at
  IoU 0.991 (an easy segment) with higher object scores near B (9.3 vs 8.5). The real test: the seal
  across the cut, click at 0 and at 100 (a seal in the new shot). Forward-only follows a wrong seal
  after the cut; two-ended switches to the clicked seal at the cut and holds it to frame 99 (score
  low right after the cut, 0.3 to 2, rising to 6 near B; IoU 0.78 to 0.92). Backward-only from 100
  correctly reports the seal lost before the cut (negative scores). So a correction click after a
  cut does what the spec wants.

**Footage limits.** The "person walking" clip is a stock clip from `~/Downloads`
(`4010187-uhd_4096_2160_25fps.mp4`, 4096x2160 25 fps, frames 6 to 16 s scaled and cropped to
1920x1080): people moving, turning and leaving the frame, not walking across it. No local clip of a
person walking across was found. The seal clip is 720p (the 1080p fps numbers come from the person
clip). Both cover the cases that matter (motion, exit, re-entry, a cut), but not long clips, thin
objects or heavy occlusion.

## For Task 2 to 4

- **Crate:** `ort = "=2.0.0-rc.15"` with default features (`download-binaries`, `ndarray`,
  `copy-dylibs`, `api-31`; ONNX Runtime 1.31.0, linked **statically** on Linux, about 30 MB added to
  the binary; the download is cached in `~/.cache/ort.pyke.io`). The spike also used `ndarray 0.17`
  only because ort pulls it; tensors were built from `(shape, Vec<f32>)`.
- **API in rc.15:** `Session::builder(&env)` needs an explicit environment
  (`ort::init().with_name(..).build()`, keep one per process); `.with_optimization_level(Level3)`,
  `.with_intra_threads(n)`, `.commit_from_file(path)`; `session.run(&mut self, ort::inputs![name =>
Tensor::from_array((shape, vec))?])`; `outputs[name].try_extract_tensor::<f32>()` gives
  `(&Shape, &[f32])` borrowed from the session, so copy out before the next run. Builder methods
  return `Error<SessionBuilder>`, which doesn't convert with `?` into `Box<dyn Error>` directly
  (`map_err(|e| e.to_string())`).
- **DirectML** (spec: Auto tries it on Windows) was not tested. The fused `MultiHeadAttention` op is
  a contrib op; check DirectML runs it, else export a `--no-fused` copy for the GPU path.
- **One frame's work order:** encoder, memory attention (bank), decoder, memory encoder. The encoder
  doesn't depend on the bank, so the next frame's encoder could overlap; not tried (both halves are
  compute-bound on the same cores).
- **Determinism:** same input, same masks across runs (three click rounds gave identical scores).
- **RAM:** at 512 about 0.55 GB for a running track; at 1024 about 2 GB. Tracking holds only 16
  bank entries and the current frame; nothing grows with clip length.
- **Not verified:** `mask_input` re-click path, fp16 or int8 models (int8 would need ONNX Runtime's
  Python tools, not installed), sizes between 512 and 1024, inputs that aren't square.

## Artifacts (scratch, not in the repo)

`/tmp/claude-1000/-home-mcris112-Storage-Projects-CloudyStudio-cloudy-clip/9957187b-0480-4cd3-8a3f-839d17ccdfae/scratchpad/automask-spike/`:
`sam2.export.py` (clean copy), `onnx_fused/` (all eight exported models: tiny/small at 1024 and 512),
`onnx/` (plain-attention 1024 exports), `spike/` (the Rust crate), `ref.py` (PyTorch reference),
`cmp.py`, `overlay.sh`, `clips/`, `out/` (per-run logs, CSVs of per-frame scores and timings, masks,
contact sheets).
