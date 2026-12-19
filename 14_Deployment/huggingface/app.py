"""Hugging Face Spaces Free Gradio (ZeroGPU / CPU Basic) + Django 5 REST API Hybrid Entrypoint.

Runs on Hugging Face Spaces ($0/month) using `sdk: gradio`:
- Imports `spaces` cleanly for ZeroGPU compatibility and decorates the Gradio inference handler with `@spaces.GPU`.
- Lets `demo.launch(prevent_thread_lock=True)` manage Hugging Face's ZeroGPU port/proxy binding natively.
- Mounts the full, unmodified 10-endpoint Django 5 / DRF REST API (`13_Backend`) at highest priority (`/api/v1`)
  directly on Gradio's FastAPI router via `a2wsgi.WSGIMiddleware` so `https://ai-forensic-analyst.site`
  (Cloudflare Pages) proxies seamlessly to this backend at $0/month.
- Automatically downloads & SHA-256 verifies the K=3 specialist weights (~507 MB) from Zenodo (10.5281/zenodo.24940579).
"""

from __future__ import annotations

# Import `spaces` before torch/gradio so Hugging Face ZeroGPU initializes cleanly
try:
    import spaces  # type: ignore[import-not-found]
except Exception:
    spaces = None

import io
import os
import secrets
import subprocess
import sys
import threading
import time
from pathlib import Path

# ---------------------------------------------------------------------------
# 1. Bootstrap repository source (if Space only hosts lightweight launcher files)
# ---------------------------------------------------------------------------
SPACE_ROOT = Path(__file__).resolve().parent
LOCAL_CANDIDATE = SPACE_ROOT
REPO_URL = os.getenv("FORENSIC_REPO_URL", "https://github.com/isthisdeception/ai-forensic-analyst.git")
REPO_BRANCH = os.getenv("FORENSIC_REPO_BRANCH", "main")

if (LOCAL_CANDIDATE / "13_Backend" / "forensic_backend").is_dir():
    REPO_ROOT = LOCAL_CANDIDATE
elif (SPACE_ROOT.parent.parent / "13_Backend" / "forensic_backend").is_dir():
    REPO_ROOT = SPACE_ROOT.parent.parent
else:
    REPO_ROOT = Path(os.getenv("FORENSIC_REPO_DIR", "/tmp/ai-forensic-analyst"))
    if not (REPO_ROOT / "13_Backend" / "forensic_backend").is_dir():
        print(f"[hf-boot] Cloning {REPO_URL} ({REPO_BRANCH}) into {REPO_ROOT} ...", flush=True)
        subprocess.run(
            ["git", "clone", "--depth", "1", "--branch", REPO_BRANCH, REPO_URL, str(REPO_ROOT)],
            check=True,
        )

BACKEND_DIR = REPO_ROOT / "13_Backend"
CORE_DIR = REPO_ROOT / "11_AI_Forensic_System"
MODELS_DIR = Path(os.getenv("FORENSIC_ARTIFACT_ROOT", "/tmp/ai-forensic-models"))
RUNTIME_DIR = Path(os.getenv("FORENSIC_RUNTIME_DIR", "/tmp/ai-forensic-runtime"))

for p in (str(BACKEND_DIR), str(CORE_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

# ---------------------------------------------------------------------------
# 2. Configure Django production environment before importing Django
# ---------------------------------------------------------------------------
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "forensic_backend.settings")
os.environ.setdefault("DJANGO_ENV", "prod")
os.environ.setdefault("DJANGO_DEBUG", "false")
if not os.environ.get("DJANGO_SECRET_KEY"):
    os.environ["DJANGO_SECRET_KEY"] = secrets.token_urlsafe(50)

os.environ.setdefault(
    "DJANGO_ALLOWED_HOSTS",
    ".hf.space,.pages.dev,ai-forensic-analyst.site,www.ai-forensic-analyst.site,localhost,127.0.0.1",
)
os.environ.setdefault(
    "CORS_ALLOWED_ORIGINS",
    ",".join(
        [
            "https://ai-forensic-analyst.site",
            "https://www.ai-forensic-analyst.site",
            "https://ai-forensic-analyst.pages.dev",
            "https://isthisdeception-ai-forensic-analyst.hf.space",
        ]
    ),
)
os.environ.setdefault(
    "CSRF_TRUSTED_ORIGINS",
    ",".join(
        [
            "https://ai-forensic-analyst.site",
            "https://www.ai-forensic-analyst.site",
            "https://ai-forensic-analyst.pages.dev",
            "https://isthisdeception-ai-forensic-analyst.hf.space",
        ]
    ),
)

os.environ.setdefault("FORENSIC_MEDIA_ROOT", str(RUNTIME_DIR / "cases"))
os.environ.setdefault("FORENSIC_LOG_DIR", str(RUNTIME_DIR / "logs"))
os.environ.setdefault("FORENSIC_EVIDENCE_REGISTRY", str(RUNTIME_DIR / "registries" / "evidence_registry.csv"))
os.environ.setdefault("FORENSIC_CASE_REGISTRY", str(RUNTIME_DIR / "registries" / "case_registry.csv"))
os.environ.setdefault("FORENSIC_ARTIFACT_ROOT", str(MODELS_DIR))
os.environ.setdefault("FORENSIC_MODEL_ID", "MODEL0001")
os.environ.setdefault("FORENSIC_SPECIALIST_MODELS", "MODEL0001,MODEL0003,MODEL0004")
os.environ.setdefault("FORENSIC_DEFAULT_ANALYSIS_MODE", "k3")
os.environ.setdefault("FORENSIC_DEVICE", "cpu")
os.environ.setdefault("FORENSIC_ASYNC_MODE", "thread")

# Ensure runtime directories and immutable CSV registry headers exist
(RUNTIME_DIR / "cases").mkdir(parents=True, exist_ok=True)
(RUNTIME_DIR / "logs").mkdir(parents=True, exist_ok=True)
(RUNTIME_DIR / "registries").mkdir(parents=True, exist_ok=True)
MODELS_DIR.mkdir(parents=True, exist_ok=True)
(BACKEND_DIR / "media").mkdir(parents=True, exist_ok=True)

from audit import HEADER as CASE_HEADER  # noqa: E402
from evidence.registry import HEADER as EV_HEADER  # noqa: E402

ev_reg_path = Path(os.environ["FORENSIC_EVIDENCE_REGISTRY"])
if not ev_reg_path.is_file() or ev_reg_path.stat().st_size == 0:
    ev_reg_path.write_text(",".join(EV_HEADER) + "\n", encoding="utf-8")

case_reg_path = Path(os.environ["FORENSIC_CASE_REGISTRY"])
if not case_reg_path.is_file() or case_reg_path.stat().st_size == 0:
    case_reg_path.write_text(",".join(CASE_HEADER) + "\n", encoding="utf-8")


# ---------------------------------------------------------------------------
# 3. Download & SHA-256 verify pretrained K=3 weights from Zenodo (zero-auth)
# ---------------------------------------------------------------------------
def _ensure_k3_weights() -> bool:
    downloader = REPO_ROOT / "14_Deployment" / "scripts" / "download_models.py"
    if not downloader.is_file():
        print(f"[hf-boot] Downloader script missing at {downloader}", flush=True)
        return False

    verify = subprocess.run(
        [sys.executable, str(downloader), "--dest", str(MODELS_DIR), "--verify-only"],
        capture_output=True,
        text=True,
    )
    if verify.returncode == 0:
        print("[hf-boot] All K=3 specialist weights verified on disk.", flush=True)
        return True

    print("[hf-boot] Downloading K=3 specialist weights from Zenodo (10.5281/zenodo.24940579)...", flush=True)
    dl = subprocess.run(
        [sys.executable, str(downloader), "--dest", str(MODELS_DIR), "--source", "zenodo"],
        timeout=600,
    )
    if dl.returncode == 0:
        print("[hf-boot] K=3 specialist weights ready.", flush=True)
        return True
    print(f"[hf-boot] Weight download returned exit code {dl.returncode}; running in graceful degradation mode.", flush=True)
    return False


if os.getenv("FORENSIC_SKIP_MODEL_DOWNLOAD", "").strip().lower() not in ("1", "true", "yes"):
    try:
        ok = _ensure_k3_weights()
    except Exception as exc:
        print(f"[hf-boot] Initial weight download error ({exc}); scheduling background retry.", flush=True)
        ok = False
    if not ok:
        threading.Thread(target=_ensure_k3_weights, daemon=True, name="zenodo-weight-retry").start()


# ---------------------------------------------------------------------------
# 4. Initialize Django WSGI application & normalized ASGI bridge for `/api/v1/*`
# ---------------------------------------------------------------------------
from a2wsgi import WSGIMiddleware  # noqa: E402
from django.core.wsgi import get_wsgi_application  # noqa: E402
from starlette.routing import Mount  # noqa: E402

django_wsgi_app = get_wsgi_application()
django_asgi_bridge = WSGIMiddleware(django_wsgi_app)


async def django_v1_asgi(scope, receive, send):
    """Normalize Starlette Mount scope so Django always receives canonical `/api/v1/...` paths."""
    patched = dict(scope)
    path = patched.get("path", "")
    root = patched.get("root_path", "")
    if root and not path.startswith(root):
        path = root.rstrip("/") + "/" + path.lstrip("/")
    if not path.startswith("/api/v1"):
        path = "/api/v1/" + path.lstrip("/")
    patched["root_path"] = ""
    patched["path"] = path
    await django_asgi_bridge(patched, receive, send)


# Disable Gradio 6 SvelteKit Node SSR proxy so FastAPI binds :7860 directly and serves mounted `/api/v1/*` routes
os.environ["GRADIO_SSR_MODE"] = "False"

# ---------------------------------------------------------------------------
# 5. Interactive Gradio UI (ZeroGPU-compatible) + Mounted Django `/api/v1` API
# ---------------------------------------------------------------------------
import gradio as gr  # noqa: E402
from PIL import Image  # noqa: E402


def _gpu_decorator(fn):
    if spaces is not None and hasattr(spaces, "GPU"):
        return spaces.GPU(duration=60)(fn)
    return fn


@_gpu_decorator
def _analyze_portrait(image: Image.Image | None, analysis_mode: str) -> str:
    if image is None:
        return "Please upload a single-face portrait image (PNG, JPEG, or WebP)."

    from image_validation.faces import count_faces_opencv  # noqa: E402
    from pipeline import run_investigation  # noqa: E402

    class _OpenCVFaceCounter:
        def count_faces(self, img: Image.Image) -> int:
            try:
                return count_faces_opencv(img)
            except Exception:
                return 1 if (img.width > 0 and img.height > 0) else 0

    buf = io.BytesIO()
    image.convert("RGB").save(buf, format="PNG")
    img_bytes = buf.getvalue()

    try:
        mode = "k3" if "K=3" in analysis_mode else "k1"
        specialists = ("MODEL0001", "MODEL0003", "MODEL0004") if mode == "k3" else ("MODEL0001",)
        res = run_investigation(
            filename="gradio_upload.png",
            data=img_bytes,
            storage_root=RUNTIME_DIR / "cases",
            evidence_registry_path=ev_reg_path,
            case_registry_path=case_reg_path,
            face_counter=_OpenCVFaceCounter(),
            model_id="MODEL0001",
            specialist_model_ids=specialists,
            artifact_root=MODELS_DIR,
            device="cpu",
            repo_root=REPO_ROOT,
        )
        if res.status == "failed":
            first_fail = res.failures[0] if res.failures else None
            code = getattr(first_fail, "error_type", None) or getattr(first_fail, "code", "intake_failed")
            msg = getattr(first_fail, "message", "Unprocessable image (requires a valid single-face portrait).")
            return f"### Intake / Validation Halted\n- **Case ID:** `{res.case_id}`\n- **Code:** `{code}`\n- **Reason:** {msg}"

        verdict = res.decision.record.decision if (res.decision and res.decision.record) else "Unknown"
        rule_path = res.decision.record.reasoning_path if (res.decision and res.decision.record) else "n/a"
        cout = res.confidence.output if (res.confidence and res.confidence.output) else None

        def _fmt(val):
            return f"{float(val):.4f}" if isinstance(val, (int, float)) else "`null`"

        probs_lines = []
        for item in (res.registered.items if res.registered else []):
            if item.evidence_type == "deep_learning_prediction":
                mid = item.raw_output.get("model_id", "model")
                prob = float(item.raw_output.get("fake_probability", 0.0))
                probs_lines.append(f"`{mid}`: {prob:.4f}")
        probs_str = " | ".join(probs_lines) if probs_lines else "Classical-only mode"

        md_lines = [
            f"### Forensic Verdict: **{verdict}**",
            f"- **Case ID:** `{res.case_id}`",
            f"- **Decision Rule:** `{rule_path}`",
            f"- **Specialist P(fake):** {probs_str}",
            f"- **4D Calibrated Confidence:** Prediction={_fmt(getattr(cout, 'prediction_confidence', None))} | "
            f"Evidence={_fmt(getattr(cout, 'evidence_confidence', None))} | "
            f"System={_fmt(getattr(cout, 'system_confidence', None))} | "
            f"Decision={_fmt(getattr(cout, 'decision_confidence', None))}",
            "",
            "For full interactive Grad-CAM heatmaps, filterable EV ledger, and JSON/HTML/Markdown report export, visit **[https://ai-forensic-analyst.site](https://ai-forensic-analyst.site)**.",
        ]
        return "\n".join(md_lines)
    except Exception as exc:
        return f"### Analysis Error\n`{type(exc).__name__}: {exc}`"


with gr.Blocks(title="AI Forensic Analyst v1.0.0") as demo:
    gr.Markdown(
        """
# AI Forensic Analyst (`v1.0.0`) — Synthetic Face Forensics Engine
**Full Web Platform:** [https://ai-forensic-analyst.site](https://ai-forensic-analyst.site) | **GitHub (MIT):** [isthisdeception/ai-forensic-analyst](https://github.com/isthisdeception/ai-forensic-analyst) | **Weights DOI:** [10.5281/zenodo.24940579](https://doi.org/10.5281/zenodo.24940579)

This Space runs the 18-module trust-bounded forensic core (`ResNet-50`, `EfficientNet-B4`, `ViT-B/16` + 8 classical forensic collectors) and exposes the canonical 10-endpoint Django 5 REST API under `/api/v1/` (check [`/api/v1/health`](/api/v1/health) and [`/api/v1/version`](/api/v1/version)).
        """
    )
    with gr.Row():
        with gr.Column(scale=1):
            inp_img = gr.Image(type="pil", label="Upload Face Portrait (Single Face)")
            inp_mode = gr.Radio(
                choices=["K=3 Full Ensemble (ResNet-50 + EffNet-B4 + ViT-B/16)", "K=1 Single Model (ResNet-50)"],
                value="K=3 Full Ensemble (ResNet-50 + EffNet-B4 + ViT-B/16)",
                label="Analysis Mode",
            )
            run_btn = gr.Button("Run Forensic Investigation", variant="primary")
        with gr.Column(scale=1):
            out_md = gr.Markdown(label="Forensic Outcome")

    run_btn.click(fn=_analyze_portrait, inputs=[inp_img, inp_mode], outputs=out_md)


if __name__ == "__main__":
    try:
        launch_result = demo.launch(ssr_mode=False, prevent_thread_lock=True)
    except TypeError:
        launch_result = demo.launch(prevent_thread_lock=True)
    gradio_app = getattr(demo, "app", None)
    if gradio_app is None and isinstance(launch_result, tuple) and launch_result:
        gradio_app = launch_result[0]
    if gradio_app is not None:
        gradio_app.router.routes.insert(0, Mount("/api/v1", app=django_v1_asgi))
        print("[hf-boot] Mounted Django 5 REST API at /api/v1 on Gradio FastAPI app.", flush=True)
    else:
        print("[hf-boot] WARNING: Could not locate Gradio FastAPI app to mount /api/v1.", flush=True)

    if hasattr(demo, "block_thread"):
        demo.block_thread()
    else:
        while True:
            time.sleep(3600)
