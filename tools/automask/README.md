# tools/automask

Makes the ONNX files of SAM 2.1 small that auto masks run (`src-tauri/src/automask/`), bundled
from `src-tauri/resources/automask/` (stored with Git LFS). A developer tool: never shipped, only
run again when the model or the export changes.

## What it makes

| File                              | Inputs → outputs                                                                                                                                                                                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `image_encoder.onnx` (any size)   | `image [1,3,S,S]` → `pix_feat_nomem [1,256,F,F]`, `vision_feat [1,256,F,F]`, `high_res_0 [1,32,4F,4F]`, `high_res_1 [1,64,2F,2F]`                                                                                                                            |
| `mask_decoder.<S>.onnx`           | `pix_feat`, `high_res_0`, `high_res_1`, `point_coords [1,P,2]` (pixels of `S`), `point_labels [1,P]` (f32), `mask_input [1,1,4F,4F]`, `has_mask_input [1]`, `multimask [1]` → `mask [1,1,4F,4F]` (logits), `iou [1,1]`, `obj_score [1,1]`, `obj_ptr [1,256]` |
| `memory_attention.<S>.onnx`       | `vision_feat`, `mem_feats [N,64,F,F]`, `mem_tpos [N]` (i64), `obj_ptrs [M,256]`, `obj_tpos [M]` → `pix_feat [1,256,F,F]`; uses ONNX Runtime's `com.microsoft.MultiHeadAttention`                                                                             |
| `memory_attention.<S>.plain.onnx` | the same in plain ONNX ops, for a provider that refuses the fused op                                                                                                                                                                                         |
| `memory_encoder.onnx` (any size)  | `vision_feat`, `mask [1,1,4F,4F]` (logits), `obj_score [1,1]`, `from_points [1]` → `maskmem [1,64,F,F]`                                                                                                                                                      |

`S` is the working size: 512 (quality `faster`) or 1024 (`better`); `F = S/16`. All tensors f32
unless noted. How the parts are used, and why they are split this way, is in
`docs/superpowers/specs/2026-11-21-auto-mask-spike.md`. The script checks its own wrappers against
SAM 2's PyTorch code before it exports (it stops if they differ).

## Reproduce

Versions used for the bundled files:

- SAM 2: `github.com/facebookresearch/sam2` at `2b90b9f5ceec907a1c18123530e92e794ad901a4`, config
  `configs/sam2.1/sam2.1_hiera_s.yaml`, checkpoint `sam2.1_hiera_small.pt` (sha256
  `6d1aa6f30de5c92224f8172114de081d104bbd23dd9dc5c58996f0cad5dc4d38`).
- Python 3.14.10 in a venv (uv): `torch==2.15.0+cpu` (with numpy, pillow, iopath, tqdm) from
  download.pytorch.org; `onnx==1.23.2` and `hydra-core==1.3.8` from PyPI.
- TorchScript exporter (`dynamo=False`), opset 17, plus the `com.microsoft` domain (version 1).

Everything downloaded lives outside the repo, in `~/.cache/cloudy-clip-automask-export/`:

```sh
D=~/.cache/cloudy-clip-automask-export
SHA=2b90b9f5ceec907a1c18123530e92e794ad901a4
mkdir -p "$D/src" "$D/ckpt"
curl -L -o "$D/src/sam2.tar.gz" "https://codeload.github.com/facebookresearch/sam2/tar.gz/$SHA"
tar -xzf "$D/src/sam2.tar.gz" -C "$D/src" && mv "$D/src/sam2-$SHA" "$D/src/sam2"
curl -L -o "$D/ckpt/sam2.1_hiera_small.pt" \
  https://dl.fbaipublicfiles.com/segment_anything_2/092824/sam2.1_hiera_small.pt
uv venv -p python3 "$D/venv"
uv pip install -p "$D/venv/bin/python" --index-url https://download.pytorch.org/whl/cpu \
  torch==2.15.0+cpu numpy pillow iopath tqdm
uv pip install -p "$D/venv/bin/python" onnx==1.23.2 hydra-core==1.3.8

# from the repo root: about 15 s on a CPU
"$D/venv/bin/python" -I tools/automask/sam2.export.py \
  --sam2 "$D/src/sam2" --ckpt "$D/ckpt/sam2.1_hiera_small.pt" --out "$D/onnx"
cp "$D/onnx/"*.onnx src-tauri/resources/automask/
```

The export is deterministic: the same versions give the same files. `--sizes` exports other
working sizes (the Rust side only knows 512 and 1024).

## Licenses

SAM 2.1 (code and checkpoint) is Apache 2.0 (`src-tauri/resources/automask/LICENSE-SAM2`, from
the SAM 2 repo); ONNX Runtime, linked into the app by the `ort` crate, is MIT
(`LICENSE-ONNXRUNTIME`). Both ship with the model files.
