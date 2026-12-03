"""Tests for K=3 multi-specialist governance, Policy A.9 numeric Grad-CAM, model caching, case listing, and image preview."""

from __future__ import annotations

import io
from pathlib import Path
from types import SimpleNamespace

import pytest
import torch
import torch.nn as nn
from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from apps.core.config import BackendConfig, load_backend_config
from audit import HEADER as CASE_HEADER
from evidence.collectors.deep_learning_specialist.fastai_export import (
    FastAIPredictor,
    Inference,
    cached_predictor_filenames,
    clear_predictor_cache,
)
from evidence.registry import HEADER as EV_HEADER


class _StubFaceCounter:
    def count_faces(self, image: Image.Image) -> int:
        return 1


class _StubGradCamPredictor:
    def __init__(self, prob: float, peak: float = 0.95) -> None:
        self.prob = prob
        self.peak = peak

    def predict(self, image: Image.Image) -> Inference:
        values = [
            [round(self.peak if (r == 6 and c == 7) else 0.15, 4) for c in range(14)]
            for r in range(14)
        ]
        return Inference(
            fake_probability=self.prob,
            embedding=[0.2, 0.4],
            model_confidence=None,
            grad_cam={
                "grid_rows": 14,
                "grid_cols": 14,
                "target_side": "positive_class",
                "layer": "backbone.layer4",
                "architecture_family": "cnn",
                "min": 0.15,
                "max": round(self.peak, 4),
                "mean": 0.1541,
                "hotspot": {"row": 6, "col": 7, "value": round(self.peak, 4)},
                "values": values,
            },
        )


def _sample_face_png() -> bytes:
    """Create a clean 224x224 RGB image with realistic spatial detail (passes calibrated_artifact_val checks)."""
    import numpy as np

    rng = np.random.default_rng(7)
    y, x = np.mgrid[0:224, 0:224]
    base = 128.0 + 38.0 * np.sin(x / 11.0) * np.cos(y / 13.0) + 18.0 * np.sin((x + y) / 7.0)
    noise = rng.normal(0.0, 4.5, size=(224, 224))
    ch0 = np.clip(base + noise, 0, 255).astype(np.uint8)
    ch1 = np.clip(base * 0.92 + 12.0 + noise, 0, 255).astype(np.uint8)
    ch2 = np.clip(base * 0.85 + 22.0 + noise, 0, 255).astype(np.uint8)
    img = Image.fromarray(np.stack([ch0, ch1, ch2], axis=-1), mode="RGB")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture()
def k3_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> tuple[APIClient, BackendConfig]:
    ev_path = tmp_path / "evidence_registry.csv"
    ev_path.write_text(",".join(EV_HEADER) + "\n", encoding="utf-8")
    case_path = tmp_path / "case_registry.csv"
    case_path.write_text(",".join(CASE_HEADER) + "\n", encoding="utf-8")
    cfg = load_backend_config(
        {
            "DJANGO_ENV": "test",
            "DJANGO_SECRET_KEY": "test-k3-secret",
            "FORENSIC_MEDIA_ROOT": str(tmp_path / "cases"),
            "FORENSIC_LOG_DIR": str(tmp_path / "logs"),
            "FORENSIC_EVIDENCE_REGISTRY": str(ev_path),
            "FORENSIC_CASE_REGISTRY": str(case_path),
            "FORENSIC_MODEL_ID": "MODEL0001",
            "FORENSIC_SPECIALIST_MODELS": "MODEL0001,MODEL0003,MODEL0004",
            "FORENSIC_ASYNC_MODE": "eager",
        }
    )
    monkeypatch.setattr(settings, "FORENSIC_CONFIG", cfg)
    monkeypatch.setattr(settings, "FORENSIC_TEST_FACE_COUNTER", _StubFaceCounter(), raising=False)
    return APIClient(), cfg


def test_k3_multi_specialist_agreement_gradcam_case_list_and_image(
    k3_env: tuple[APIClient, BackendConfig],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, _cfg = k3_env
    monkeypatch.setattr(
        settings,
        "FORENSIC_TEST_PREDICTOR",
        {
            "MODEL0001": _StubGradCamPredictor(0.94, peak=0.98),
            "MODEL0003": _StubGradCamPredictor(0.89, peak=0.88),
            "MODEL0004": _StubGradCamPredictor(0.97, peak=0.99),
        },
        raising=False,
    )

    # Create K=3 case
    res = client.post("/cases", {"analysis_mode": "k3"}, format="json")
    assert res.status_code == 201
    created = res.json()
    case_id = created["case_id"]
    assert created["analysis_mode"] == "k3"
    assert created["specialist_models"] == ["MODEL0001", "MODEL0003", "MODEL0004"]

    png_bytes = _sample_face_png()
    up = client.post(
        f"/cases/{case_id}/upload",
        {"file": SimpleUploadedFile("sample_k3.png", png_bytes, content_type="image/png")},
        format="multipart",
    )
    assert up.status_code == 200
    assert up.json()["job_status"] == "completed"

    # Decision should be Fake (all 3 agree above frozen thresholds)
    dec = client.get(f"/cases/{case_id}/decision")
    assert dec.status_code == 200
    assert dec.json()["decision"] == "Fake"

    # Evidence should contain 3 deep_learning_prediction items
    ev = client.get(f"/cases/{case_id}/evidence?validated_only=true")
    assert ev.status_code == 200
    dl_items = [item for item in ev.json()["items"] if item["evidence_type"] == "deep_learning_prediction"]
    assert len(dl_items) == 3
    assert {item["processed_output"]["model_id"] for item in dl_items} == {"MODEL0001", "MODEL0003", "MODEL0004"}

    # Explanation should contain recorded Policy A.9 numeric Grad-CAM with multi-specialist consensus
    expl = client.get(f"/cases/{case_id}/explanation?include_reasoning=true")
    assert expl.status_code == 200
    expl_body = expl.json()
    grad_entry = next(m for m in expl_body["methods"] if m["method"] == "grad_cam")
    assert grad_entry["status"] == "recorded"
    assert grad_entry["data"]["grid_rows"] == 14
    assert grad_entry["data"]["grid_cols"] == 14
    assert grad_entry["data"]["mode"] == "multi_specialist_consensus"
    assert set(grad_entry["data"]["specialists"].keys()) == {"MODEL0001", "MODEL0003", "MODEL0004"}
    assert len(expl_body["reasoning"]["sentences"]) >= 3

    # GET /cases lists persisted cases
    listed = client.get("/cases")
    assert listed.status_code == 200
    assert listed.json()["count"] == 1
    assert listed.json()["cases"][0]["case_id"] == case_id
    assert listed.json()["cases"][0]["analysis_mode"] == "k3"

    # GET /cases/{id}/image returns uploaded bytes
    img_res = client.get(f"/cases/{case_id}/image")
    assert img_res.status_code == 200
    assert img_res["Content-Type"] == "image/png"
    assert img_res.content == png_bytes

    # GET /version lists available models without loading weights
    ver = client.get("/version")
    assert ver.status_code == 200
    ver_body = ver.json()
    assert ver_body["default_specialist_models"] == ["MODEL0001", "MODEL0003", "MODEL0004"]
    assert len(ver_body["available_models"]) == 3


def test_k3_multi_specialist_disagreement_abstains_inconclusive(
    k3_env: tuple[APIClient, BackendConfig],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, _cfg = k3_env
    # CNNs say Fake, ViT says Real -> governed abstention (Inconclusive)
    monkeypatch.setattr(
        settings,
        "FORENSIC_TEST_PREDICTOR",
        {
            "MODEL0001": _StubGradCamPredictor(0.91),
            "MODEL0003": _StubGradCamPredictor(0.84),
            "MODEL0004": _StubGradCamPredictor(0.08),
        },
        raising=False,
    )
    res = client.post("/cases", {"analysis_mode": "k3"}, format="json")
    assert res.status_code == 201
    case_id = res.json()["case_id"]

    up = client.post(
        f"/cases/{case_id}/upload",
        {"file": SimpleUploadedFile("contested.png", _sample_face_png(), content_type="image/png")},
        format="multipart",
    )
    assert up.status_code == 200
    dec = client.get(f"/cases/{case_id}/decision")
    assert dec.status_code == 200
    assert dec.json()["decision"] == "Inconclusive"


def test_real_pytorch_cnn_gradcam_and_cache_helpers() -> None:
    clear_predictor_cache()
    assert cached_predictor_filenames() == ()

    class _TinyCNN(nn.Module):
        def __init__(self) -> None:
            super().__init__()
            self.conv = nn.Conv2d(3, 8, kernel_size=3, padding=1)
            self.pool = nn.AdaptiveAvgPool2d((1, 1))
            self.fc = nn.Linear(8, 2)

        def forward(self, x):
            h = torch.relu(self.conv(x))
            return self.fc(self.pool(h).flatten(1))

    model = _TinyCNN().eval()

    class _FakeDL:
        def __init__(self, tensor):
            self._tensor = tensor

        def one_batch(self):
            return (self._tensor,)

    class _FakeLearner:
        def __init__(self, m):
            self.model = m
            self.dls = SimpleNamespace(
                vocab=["real", "fake"],
                test_dl=lambda imgs: _FakeDL(torch.randn(1, 3, 28, 28)),
            )

        def predict(self, _img):
            return ("fake", 1, torch.tensor([0.12, 0.88]))

    predictor = FastAIPredictor(_FakeLearner(model), positive_class="fake", device="cpu")
    img = Image.new("RGB", (64, 64), color=(120, 90, 140))
    inf = predictor.predict(img, compute_attribution=True)
    assert pytest.approx(inf.fake_probability, abs=1e-5) == 0.88
    assert inf.grad_cam is not None
    assert inf.grad_cam["grid_rows"] == 14
    assert inf.grad_cam["grid_cols"] == 14
    assert inf.grad_cam["architecture_family"] == "cnn"
    assert len(inf.grad_cam["values"]) == 14
    assert len(inf.grad_cam["values"][0]) == 14
