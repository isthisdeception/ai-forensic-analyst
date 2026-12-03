"""Load a FastAI export when a local file is present, with thread-safe caching and Policy A.9 numeric Grad-CAM.

Import of FastAI/PyTorch stays inside functions so lightweight unit tests and `/health` never import heavy ML libraries.
"""

from __future__ import annotations

import os
import pathlib
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from PIL import Image


class ModelLoadError(RuntimeError):
    """The export could not be loaded. The caller records model_unavailable and no probability."""


@dataclass(frozen=True)
class Inference:
    fake_probability: float
    embedding: list[float] | None = None
    model_confidence: float | None = None
    grad_cam: dict[str, Any] | None = None


_CACHE_LOCK = threading.Lock()
_PREDICTOR_CACHE: dict[tuple[str, str, str], "FastAIPredictor"] = {}


def clear_predictor_cache() -> None:
    """Clear the in-memory FastAI predictor cache (used by tests and explicit reloads)."""

    with _CACHE_LOCK:
        _PREDICTOR_CACHE.clear()


def cached_predictor_filenames() -> tuple[str, ...]:
    """Return sorted export filenames currently cached in memory without loading any weights."""

    with _CACHE_LOCK:
        return tuple(sorted({Path(key[0]).name for key in _PREDICTOR_CACHE}))


def _find_gradcam_target(model) -> tuple[Any, str, str] | None:
    """Locate the best spatial attribution layer for CNN (last Conv2d) or ViT (last transformer block)."""

    import torch.nn as nn

    # 1. Vision Transformer (timm ViT inside FastAI learner: has `.blocks` with patch tokens)
    for name, module in model.named_modules():
        if hasattr(module, "blocks") and isinstance(getattr(module, "blocks"), nn.Sequential) and len(module.blocks) > 0:
            target = getattr(module, "norm", None) or module.blocks[-1]
            return target, f"{name or 'vit'}.norm" if getattr(module, "norm", None) is not None else f"{name or 'vit'}.blocks[-1]", "vit"

    # 2. CNN (ResNet-50, EfficientNet-B4, etc.): last Conv2d layer
    last_conv = None
    last_name = ""
    for name, module in model.named_modules():
        if isinstance(module, nn.Conv2d):
            last_conv = module
            last_name = name
    if last_conv is not None:
        return last_conv, last_name or "conv2d", "cnn"
    return None


def _normalize_grid(grid_2d) -> dict[str, Any] | None:
    """Convert a 2D tensor/array into a compact 14x14 Policy A.9 numeric JSON attribution grid."""

    import torch
    import torch.nn.functional as F

    tensor = grid_2d.detach().float()
    if tensor.ndim != 2 or tensor.numel() == 0:
        return None
    resized = F.interpolate(
        tensor.unsqueeze(0).unsqueeze(0),
        size=(14, 14),
        mode="bilinear",
        align_corners=False,
    ).squeeze(0).squeeze(0)

    t_min = float(resized.min().item())
    t_max = float(resized.max().item())
    if t_max > t_min:
        norm = (resized - t_min) / (t_max - t_min)
    else:
        norm = torch.zeros_like(resized)

    values = [[round(float(v), 4) for v in row] for row in norm.cpu().tolist()]
    flat_idx = int(torch.argmax(norm).item())
    hot_r, hot_c = divmod(flat_idx, 14)
    return {
        "grid_rows": 14,
        "grid_cols": 14,
        "min": round(float(norm.min().item()), 4),
        "max": round(float(norm.max().item()), 4),
        "mean": round(float(norm.mean().item()), 4),
        "hotspot": {
            "row": hot_r,
            "col": hot_c,
            "value": round(float(norm[hot_r, hot_c].item()), 4),
        },
        "values": values,
    }


class FastAIPredictor:
    def __init__(self, learn, positive_class: str, *, device: str = "cpu") -> None:
        self._learn = learn
        self._device = device
        self._infer_lock = threading.Lock()
        vocab = [str(label) for label in learn.dls.vocab]
        if positive_class not in vocab:
            raise ModelLoadError(f"vocab has no {positive_class!r}")
        self._index = vocab.index(positive_class)

    def _compute_grad_cam(self, image: Image.Image) -> dict[str, Any] | None:
        """Compute a compact 14x14 numeric Grad-CAM grid without producing rendered images or decision words."""

        try:
            import math
            import torch
            from fastai.vision.core import PILImage

            model = self._learn.model
            located = _find_gradcam_target(model)
            if located is None:
                return None
            target_layer, layer_name, arch_kind = located

            activations: list[torch.Tensor] = []
            gradients: list[torch.Tensor] = []

            def fwd_hook(_mod, _inp, output):
                out = output[0] if isinstance(output, (tuple, list)) else output
                activations.append(out)
                if out.requires_grad:
                    out.register_hook(lambda grad: gradients.append(grad))

            rgb = image.convert("RGB")
            dl = self._learn.dls.test_dl([PILImage.create(rgb)])
            batch = dl.one_batch()
            xb = batch[0] if isinstance(batch, (tuple, list)) else batch
            if not isinstance(xb, torch.Tensor):
                return None

            was_training = model.training
            handle = target_layer.register_forward_hook(fwd_hook)
            try:
                model.eval()
                xb_req = xb.detach().clone().requires_grad_(True)
                with torch.enable_grad():
                    model.zero_grad(set_to_none=True)
                    logits = model(xb_req)
                    if isinstance(logits, (tuple, list)):
                        logits = logits[0]
                    if logits.ndim == 2 and logits.shape[1] > self._index:
                        score = logits[0, self._index]
                    else:
                        score = logits.reshape(-1)[0]
                    score.backward()
            finally:
                handle.remove()
                model.zero_grad(set_to_none=True)
                model.train(was_training)

            if not activations or not gradients:
                return None
            act = activations[-1][0]
            grad = gradients[-1][0]

            if arch_kind == "vit" and act.ndim == 2:
                # Patch tokens [1 + H*W, C] -> drop CLS token
                n_tokens = act.shape[0]
                side = int(math.isqrt(n_tokens - 1))
                if side * side == n_tokens - 1 and side > 1:
                    patch_act = act[1:, :]
                    patch_grad = grad[1:, :]
                else:
                    side = int(math.isqrt(n_tokens))
                    if side * side != n_tokens or side <= 1:
                        return None
                    patch_act = act
                    patch_grad = grad
                cam_1d = torch.relu((patch_act * patch_grad).mean(dim=-1))
                cam_2d = cam_1d.reshape(side, side)
            elif act.ndim == 3:
                # CNN feature map [C, H, W]
                weights = grad.mean(dim=(1, 2), keepdim=True)
                cam_2d = torch.relu((weights * act).sum(dim=0))
            else:
                return None

            grid = _normalize_grid(cam_2d)
            if grid is None:
                return None
            grid["target_side"] = "positive_class"
            grid["layer"] = layer_name
            grid["architecture_family"] = arch_kind
            return grid
        except Exception:
            return None

    def predict(self, image: Image.Image, *, compute_attribution: bool = True) -> Inference:
        with self._infer_lock:
            _decision, _index, probs = self._learn.predict(image.convert("RGB"))
            fake_prob = float(probs[self._index])
            grad_cam = self._compute_grad_cam(image) if compute_attribution else None
            return Inference(fake_probability=fake_prob, grad_cam=grad_cam)


def _load_learner_cross_platform(export_path: Path, *, cpu: bool):
    """Load a FastAI export saved on Linux/Kaggle safely on both Linux and Windows."""

    from fastai.learner import load_learner

    if os.name != "nt":
        return load_learner(export_path, cpu=cpu)

    # Linux-pickled FastAI learners embed pathlib.PosixPath objects; alias temporarily on Windows.
    saved_posix = pathlib.PosixPath
    try:
        pathlib.PosixPath = pathlib.WindowsPath  # type: ignore[misc]
        return load_learner(export_path, cpu=cpu)
    finally:
        pathlib.PosixPath = saved_posix  # type: ignore[misc]


def load_fastai_predictor(
    export_path: Path,
    positive_class: str,
    device: str = "cpu",
    *,
    use_cache: bool = True,
) -> FastAIPredictor:
    cache_key = (str(export_path.resolve()), positive_class, device)
    if use_cache:
        with _CACHE_LOCK:
            cached = _PREDICTOR_CACHE.get(cache_key)
            if cached is not None:
                return cached

    try:
        import fastai.learner  # noqa: F401
    except ImportError as exc:
        raise ModelLoadError("fastai is not installed") from exc

    with _CACHE_LOCK:
        if use_cache and cache_key in _PREDICTOR_CACHE:
            return _PREDICTOR_CACHE[cache_key]
        try:
            learn = _load_learner_cross_platform(export_path, cpu=device == "cpu")
        except Exception as exc:
            raise ModelLoadError(f"{exc.__class__.__name__}: {exc}") from exc
        predictor = FastAIPredictor(learn, positive_class, device=device)
        if use_cache:
            _PREDICTOR_CACHE[cache_key] = predictor
        return predictor
