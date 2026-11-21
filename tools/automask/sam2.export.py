"""Exports SAM 2.1 to the ONNX parts Cloudy Clip's auto mask runs (src-tauri/src/automask).

Developer tool, never shipped. See README.md next to this file for the setup and the exact
versions. Builds SAM 2's video predictor (so its eval overrides apply) and wraps four parts whose
only dynamic shapes are the prompt count, the memory bank's length and, for the two parts that
serve every size, the picture's size; every list decision of the predictor (which memories, their
time positions) is left to Rust:

- image_encoder.onnx        image [1,3,S,S] (any S) -> pix_feat_nomem, vision_feat, high_res_0, high_res_1
- mask_decoder.<S>.onnx     prompt encoder + mask decoder + object pointer head
- memory_attention.<S>.onnx the bank attended by the current frame (fused attention, ONNX Runtime's
                            com.microsoft.MultiHeadAttention); memory_attention.<S>.plain.onnx is
                            the same in plain ONNX ops, for a provider that refuses the fused op
- memory_encoder.onnx       the frame and its mask into one memory entry (any size)

Usage: python -I sam2.export.py --sam2 <sam2 checkout> --ckpt sam2.1_hiera_small.pt --out <dir>
"""

import argparse
import sys
from pathlib import Path

import torch
import torch.nn.functional as F
from torch import nn

OPSET = 17
CONFIG = "configs/sam2.1/sam2.1_hiera_s.yaml"


def load(sam2_dir: Path, ckpt: Path, size: int):
    sys.path.insert(0, str(sam2_dir))
    from sam2.build_sam import build_sam2_video_predictor

    return build_sam2_video_predictor(
        CONFIG, str(ckpt), device="cpu", hydra_overrides_extra=[f"++model.image_size={size}"]
    )


def traced_pos_embed(self, hw):
    """Hiera's _get_pos_embed with the size taken from the traced input, not baked, so one
    image encoder serves every input size."""
    h, w = hw
    window = self.pos_embed_window
    pos = F.interpolate(self.pos_embed, size=(h, w), mode="bicubic")
    pos = pos + window.repeat(1, 1, h // window.shape[2], w // window.shape[3])
    return pos.permute(0, 2, 3, 1)


class ImageEncoder(nn.Module):
    def __init__(self, sam):
        super().__init__()
        self.sam = sam
        trunk = sam.image_encoder.trunk
        trunk._get_pos_embed = traced_pos_embed.__get__(trunk)

    def forward(self, image):
        fpn = self.sam.forward_image(image)["backbone_fpn"]  # conv_s0 / conv_s1 already applied
        vision = fpn[-1]
        return vision + self.sam.no_mem_embed.view(1, -1, 1, 1), vision, fpn[0], fpn[1]


class MaskDecoder(nn.Module):
    """Prompt encoder, SAM mask decoder and object pointer head. `multimask` 1 picks the best of
    masks 1..3 (and its token); 0 takes mask 0, or the best of 1..3 when mask 0 is unstable."""

    def __init__(self, sam):
        super().__init__()
        self.sam = sam

    def forward(
        self, pix_feat, high_res_0, high_res_1, point_coords, point_labels, mask_input,
        has_mask_input, multimask,
    ):
        sam, pe, dec = self.sam, self.sam.sam_prompt_encoder, self.sam.sam_mask_decoder
        sparse = pe._embed_points(point_coords, point_labels, pad=True)
        has = has_mask_input.view(1, 1, 1, 1)
        dense = has * pe._embed_masks(mask_input) + (1 - has) * pe.no_mask_embed.weight.view(
            1, -1, 1, 1
        )
        masks, ious, tokens, obj_score = dec.predict_masks(
            image_embeddings=pix_feat,
            image_pe=pe.get_dense_pe(),
            sparse_prompt_embeddings=sparse,
            dense_prompt_embeddings=dense,
            repeat_image=False,
            high_res_features=[high_res_0, high_res_1],
        )
        best = torch.argmax(ious[0, 1:]) + 1
        multi_mask, multi_iou, multi_token = masks[:, best], ious[:, best], tokens[:, best]
        flat = masks[0, 0].flatten()
        delta = dec.dynamic_multimask_stability_delta
        inter = (flat > delta).float().sum()
        union = (flat > -delta).float().sum()
        stability = torch.where(union > 0, inter / union.clamp(min=1), torch.ones_like(union))
        stable = stability >= dec.dynamic_multimask_stability_thresh
        single_mask = torch.where(stable, masks[:, 0], multi_mask)
        single_iou = torch.where(stable, ious[:, 0], multi_iou)
        many = multimask.view(()) > 0.5
        mask = torch.where(many, multi_mask, single_mask).unsqueeze(1)
        iou = torch.where(many, multi_iou, single_iou).view(1, 1)
        token = torch.where(many, multi_token, tokens[:, 0])
        appearing = obj_score > 0
        mask = torch.where(appearing.view(1, 1, 1, 1), mask, torch.full_like(mask, -1024.0))
        seen = appearing.float()
        obj_ptr = seen * sam.obj_ptr_proj(token) + (1 - seen) * sam.no_obj_ptr
        return mask, iou, obj_score, obj_ptr


class MemoryEncoder(nn.Module):
    """`from_points` 1 binarizes the mask (a clicked frame), 0 takes its sigmoid (a tracked one)."""

    def __init__(self, sam):
        super().__init__()
        self.sam = sam

    def forward(self, vision_feat, mask, obj_score, from_points):
        sam = self.sam
        # x4 rather than a size, so one graph serves every input size
        high = F.interpolate(mask, scale_factor=4.0, mode="bilinear", align_corners=False)
        binary = from_points.view(1, 1, 1, 1) > 0.5
        prob = torch.where(binary, (high > 0).float(), torch.sigmoid(high))
        prob = prob * sam.sigmoid_scale_for_mem_enc + sam.sigmoid_bias_for_mem_enc
        feats = sam.memory_encoder(vision_feat, prob, skip_mask_sigmoid=True)["vision_features"]
        absent = 1 - (obj_score > 0).float()
        return feats + absent.view(1, 1, 1, 1) * sam.no_obj_embed_spatial.view(1, -1, 1, 1)


class FusedAttention(torch.autograd.Function):
    """softmax(q k^T / sqrt(d)) v, exported as one ONNX Runtime MultiHeadAttention node."""

    @staticmethod
    def forward(ctx, q, k, v):
        return F.scaled_dot_product_attention(q, k, v)

    @staticmethod
    def symbolic(g, q, k, v):
        return g.op("com.microsoft::MultiHeadAttention", q, k, v, num_heads_i=1)


def rope_tables(dim: int, side: int, theta: float = 10000.0):
    """SAM 2's axial RoPE (compute_axial_cis) as real cos/sin tables of [side*side, dim/2]."""
    freqs = 1.0 / (theta ** (torch.arange(0, dim, 4)[: dim // 4].float() / dim))
    t = torch.arange(side * side, dtype=torch.float32)
    angles = torch.cat([torch.outer(t % side, freqs), torch.outer(torch.div(t, side, rounding_mode="floor"), freqs)], dim=-1)
    return angles.cos(), angles.sin()


def rotate(x, cos, sin):
    """Rotates adjacent pairs of the last axis of x [..., T, d] by the angles of the T positions."""
    pairs = x.reshape(*x.shape[:-1], -1, 2)
    a, b = pairs[..., 0], pairs[..., 1]
    return torch.stack([a * cos - b * sin, a * sin + b * cos], dim=-1).flatten(-2)


class MemoryAttention(nn.Module):
    """SAM 2's memory attention with the RoPE rewritten in real numbers (ONNX has no complex
    tensors), the constant positional encodings baked, and the bank given as tensors:
    mem_feats [N,64,F,F] with mem_tpos [N] (index into maskmem_tpos_enc), obj_ptrs [M,256] with
    obj_tpos [M] (signed frame distance over the pointer span)."""

    def __init__(self, sam, side: int, fused: bool):
        super().__init__()
        self.sam, self.fused, self.side = sam, fused, side
        attn = sam.memory_attention
        dim = attn.layers[0].self_attn.internal_dim
        cos, sin = rope_tables(dim, side)
        self.register_buffer("cos", cos)
        self.register_buffer("sin", sin)
        image_pos = sam.image_encoder.neck.position_encoding(torch.zeros(1, sam.hidden_dim, side, side))
        self.register_buffer("image_pos", image_pos.flatten(2).permute(0, 2, 1))
        mem_pos = sam.memory_encoder.position_encoding(torch.zeros(1, sam.mem_dim, side, side))
        self.register_buffer("mem_pos", mem_pos.flatten(2).permute(0, 2, 1))

    def attend(self, q, k, v):
        if self.fused:
            return FusedAttention.apply(q, k, v)
        return F.scaled_dot_product_attention(q, k, v)

    def forward(self, vision_feat, mem_feats, mem_tpos, obj_ptrs, obj_tpos):
        sam, attn = self.sam, self.sam.memory_attention
        cells, mem_dim = self.side * self.side, sam.mem_dim
        out = vision_feat.flatten(2).permute(0, 2, 1) + 0.1 * self.image_pos  # [1, FF, C]

        mem = mem_feats.flatten(2).permute(0, 2, 1)  # [N, FF, 64]
        mem_pos = self.mem_pos + sam.maskmem_tpos_enc[mem_tpos].view(-1, 1, mem_dim)
        ptr_pos = sam.obj_ptr_tpos_proj(_sine(obj_tpos, sam.hidden_dim))  # [M, 64]
        # a pointer is 256 wide, the memory 64: each pointer is four tokens with its position
        ptrs = obj_ptrs.reshape(1, -1, mem_dim)
        ptr_pos = ptr_pos.unsqueeze(1).expand(-1, sam.hidden_dim // mem_dim, -1).reshape(1, -1, mem_dim)
        values = torch.cat([mem.reshape(1, -1, mem_dim), ptrs], dim=1)

        for layer in attn.layers:
            sa = layer.self_attn
            x = layer.norm1(out)
            q = rotate(sa.q_proj(x), self.cos, self.sin)
            k = rotate(sa.k_proj(x), self.cos, self.sin)
            out = out + sa.out_proj(self.attend(q, k, sa.v_proj(x)))

            ca = layer.cross_attn_image
            x = layer.norm2(out)
            q = rotate(ca.q_proj(x), self.cos, self.sin)
            # spatial keys get RoPE per memory frame; pointer keys get none (num_k_exclude_rope)
            k_mem = rotate(ca.k_proj(mem + mem_pos).reshape(-1, cells, q.shape[-1]), self.cos, self.sin)
            k_ptr = ca.k_proj(ptrs + ptr_pos)
            k = torch.cat([k_mem.reshape(1, -1, q.shape[-1]), k_ptr], dim=1)
            out = out + ca.out_proj(self.attend(q, k, ca.v_proj(values)))

            x = layer.norm3(out)
            out = out + layer.linear2(layer.activation(layer.linear1(x)))
        out = attn.norm(out)
        return out.permute(0, 2, 1).reshape(1, sam.hidden_dim, self.side, self.side)


def _sine(pos, dim, temperature=10000):
    """SAM 2's get_1d_sine_pe."""
    half = dim // 2
    dim_t = torch.arange(half, dtype=torch.float32)
    dim_t = temperature ** (2 * torch.div(dim_t, 2, rounding_mode="floor") / half)
    x = pos.unsqueeze(-1) / dim_t
    return torch.cat([x.sin(), x.cos()], dim=-1)


def check_memory_attention(sam, side):
    """The wrapper must match SAM 2's own _prepare_memory_conditioned_features."""
    torch.manual_seed(0)
    C, mem_dim = sam.hidden_dim, sam.mem_dim
    vision = torch.randn(1, C, side, side)
    mem_pos = sam.memory_encoder.position_encoding(torch.zeros(1, mem_dim, side, side))
    entry = lambda: {"maskmem_features": torch.randn(1, mem_dim, side, side), "maskmem_pos_enc": [mem_pos], "obj_ptr": torch.randn(1, C)}
    cond, f1, f2 = entry(), entry(), entry()
    output_dict = {"cond_frame_outputs": {0: cond}, "non_cond_frame_outputs": {1: f1, 2: f2}}
    image_pos = sam.image_encoder.neck.position_encoding(torch.zeros(1, C, side, side))
    expected = sam._prepare_memory_conditioned_features(
        frame_idx=3, is_init_cond_frame=False,
        current_vision_feats=[vision.flatten(2).permute(2, 0, 1)],
        current_vision_pos_embeds=[image_pos.flatten(2).permute(2, 0, 1)],
        feat_sizes=[(side, side)], output_dict=output_dict, num_frames=10,
    )
    D = min(10, sam.max_obj_ptrs_in_encoder) - 1
    got = MemoryAttention(sam, side, fused=False)(
        vision,
        torch.cat([cond["maskmem_features"], f2["maskmem_features"], f1["maskmem_features"]]),
        torch.tensor([6, 0, 1]),
        torch.cat([cond["obj_ptr"], f2["obj_ptr"], f1["obj_ptr"]]),
        torch.tensor([3 / D, 1 / D, 2 / D]),
    )
    err = (got - expected).abs().max().item()
    assert err < 1e-3, f"memory attention differs from SAM 2 by {err}"


def check_mask_decoder(sam, side):
    """The wrapper must match SAM 2's own _forward_sam_heads, with one click and with two."""
    torch.manual_seed(1)
    feats = [torch.randn(1, sam.hidden_dim, side, side), torch.randn(1, 32, side * 4, side * 4), torch.randn(1, 64, side * 2, side * 2)]
    S = sam.image_size
    for coords, labels in [([[0.3, 0.6]], [1]), ([[0.3, 0.6], [0.7, 0.2]], [1, 0])]:
        pts = torch.tensor([coords]) * S
        lab = torch.tensor([labels], dtype=torch.int32)
        many = len(labels) == 1
        _, _, iou, low, _, ptr, score = sam._forward_sam_heads(
            backbone_features=feats[0], point_inputs={"point_coords": pts, "point_labels": lab},
            high_res_features=feats[1:], multimask_output=many,
        )
        got = MaskDecoder(sam)(
            feats[0], feats[1], feats[2], pts, lab.float(), torch.zeros(1, 1, side * 4, side * 4),
            torch.zeros(1), torch.tensor([1.0 if many else 0.0]),
        )
        err = max((got[0] - low).abs().max().item(), (got[3] - ptr).abs().max().item(), (got[2] - score).abs().max().item())
        assert err < 1e-3, f"mask decoder differs from SAM 2 by {err}"


def export(module, args, path, names_in, names_out, dynamic):
    torch.onnx.export(
        module, args, str(path), dynamo=False, opset_version=OPSET, input_names=names_in,
        output_names=names_out, dynamic_axes=dynamic, custom_opsets={"com.microsoft": 1},
        do_constant_folding=True,
    )
    print(f"{path.name}: {path.stat().st_size / 1e6:.1f} MB")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--sam2", type=Path, required=True, help="checkout of facebookresearch/sam2")
    parser.add_argument("--ckpt", type=Path, required=True, help="sam2.1_hiera_small.pt")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--sizes", type=int, nargs="+", default=[512, 1024])
    a = parser.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)

    with torch.no_grad():
        for S in a.sizes:
            sam = load(a.sam2.resolve(), a.ckpt.resolve(), S)
            side = S // sam.backbone_stride
            C, M = sam.hidden_dim, sam.mem_dim
            check_memory_attention(sam, side)
            check_mask_decoder(sam, side)

            image = torch.randn(1, 3, S, S)
            expected = sam.image_encoder(image)["backbone_fpn"][-1]
            nomem, vision, hr0, hr1 = ImageEncoder(sam)(image)
            err = (vision - expected).abs().max().item()
            assert err < 1e-4, f"image encoder differs from SAM 2 by {err}"
            if S == a.sizes[0]:
                export(
                    ImageEncoder(sam), (image,), a.out / "image_encoder.onnx", ["image"],
                    ["pix_feat_nomem", "vision_feat", "high_res_0", "high_res_1"],
                    {"image": {2: "S", 3: "S"}, "pix_feat_nomem": {2: "F", 3: "F"}, "vision_feat": {2: "F", 3: "F"},
                     "high_res_0": {2: "H0", 3: "H0"}, "high_res_1": {2: "H1", 3: "H1"}},
                )

            low = side * 4
            export(
                MaskDecoder(sam),
                (nomem, hr0, hr1, torch.tensor([[[10.0, 20.0]]]), torch.tensor([[1.0]]),
                 torch.zeros(1, 1, low, low), torch.zeros(1), torch.ones(1)),
                a.out / f"mask_decoder.{S}.onnx",
                ["pix_feat", "high_res_0", "high_res_1", "point_coords", "point_labels", "mask_input", "has_mask_input", "multimask"],
                ["mask", "iou", "obj_score", "obj_ptr"],
                {"point_coords": {1: "P"}, "point_labels": {1: "P"}},
            )

            bank = (vision, torch.randn(3, M, side, side), torch.tensor([6, 0, 1]), torch.randn(2, C), torch.tensor([0.2, 0.1]))
            names = ["vision_feat", "mem_feats", "mem_tpos", "obj_ptrs", "obj_tpos"]
            axes = {"mem_feats": {0: "N"}, "mem_tpos": {0: "N"}, "obj_ptrs": {0: "M"}, "obj_tpos": {0: "M"}}
            export(MemoryAttention(sam, side, fused=True), bank, a.out / f"memory_attention.{S}.onnx", names, ["pix_feat"], axes)
            export(MemoryAttention(sam, side, fused=False), bank, a.out / f"memory_attention.{S}.plain.onnx", names, ["pix_feat"], axes)

            if S == a.sizes[0]:
                export(
                    MemoryEncoder(sam),
                    (vision, torch.randn(1, 1, low, low), torch.ones(1, 1), torch.ones(1)),
                    a.out / "memory_encoder.onnx",
                    ["vision_feat", "mask", "obj_score", "from_points"],
                    ["maskmem"],
                    {"vision_feat": {2: "F", 3: "F"}, "mask": {2: "L", 3: "L"}, "maskmem": {2: "F", 3: "F"}},
                )


if __name__ == "__main__":
    main()
