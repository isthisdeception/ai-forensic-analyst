# AI Forensic Analyst

[![Live Site](https://img.shields.io/badge/live-ai--forensic--analyst.site-0f172a?style=flat-square)](https://ai-forensic-analyst.site)
[![CI](https://github.com/isthisdeception/ai-forensic-analyst/actions/workflows/ci.yml/badge.svg)](https://github.com/isthisdeception/ai-forensic-analyst/actions/workflows/ci.yml)
[![Python](https://img.shields.io/badge/python-3.11%2B-1e40af?style=flat-square)](./environment/versions.lock.md)
[![Stack](https://img.shields.io/badge/stack-Django%205%20%7C%20React%2018%20%7C%20PyTorch-0f766e?style=flat-square)](./14_Deployment/docker-compose.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](./LICENSE)

Evidence-driven digital forensics platform for evaluating whether human face media is authentic or AI-generated. Built around a **K=3 cross-paradigm specialist ensemble** (ResNet-50, EfficientNet-B4, ViT-B/16), classical image forensics collectors, an append-only evidence registry, four-dimensional calibrated confidence, an isolated 4-way decision engine (`Real`, `Fake`, `Inconclusive`, `Unknown`), and 3-model consensus Grad-CAM explanations.

**Live deployment:** https://ai-forensic-analyst.site

![AI Forensic Analyst](./12_Web/public/website-preview.png)

---

## Motivation

Single-backbone deepfake detectors achieve strong in-distribution accuracy yet fail silently under generator or camera-domain shift. In controlled evaluations across five public corpora (`DS0001`–`DS0005`), even a Vision Transformer reaching **0.975 ROC-AUC** in-distribution exhibits **64.0% FNR** on DiFF diffusion portraits, **82.1% FNR** on Synthbuster, and **62.5% FPR** on genuine FairFace photos; under leave-one-generator-out holdout (`EXP0002`, Stable Diffusion excluded from training), ResNet-50 recall drops to **15.2%**.

Rather than emitting an overconfident binary label from one model, **AI Forensic Analyst** separates evidence extraction from decision logic:

1. Multiple neural architectures (`ResNet-50`, `EfficientNet-B4`, `ViT-B/16`) and classical forensic collectors (EXIF/metadata, image statistics, face detection/quality, frequency spectrum, JPEG compression, color, texture) emit typed evidence items (`EVxxxxxx`).
2. Raw observations are logged to an append-only registry and graded non-destructively for reliability.
3. Validated evidence is combined via a swappable `FusionStrategy` and scored across four validation-calibrated confidence dimensions (`prediction`, `evidence`, `system`, `decision`).
4. A pixel-blind **Decision Engine** consumes only validated fusion and confidence outputs to return `Real`, `Fake`, `Inconclusive`, or `Unknown`—explicitly abstaining when cross-paradigm specialists disagree or image quality is degraded.
5. Every claim in the explanation and exported case report (JSON, Markdown, HTML) cites the underlying `EVxxxxxx` record alongside 3-model consensus Grad-CAM maps.

---

## Architecture

```mermaid
flowchart LR
    UI["React + Vite Web App\n(12_Web)"] --> Proxy["Nginx Reverse Proxy\n(TLS / SPA / /api/v1)"]
    Proxy --> API["Django + DRF API\n(13_Backend)"]
    API --> Ingest["Input & Validation\nMOD001–MOD002"]
    Ingest --> Spec["K=3 Specialists\nResNet-50 | EfficientNet-B4 | ViT-B/16"]
    Ingest --> Classic["Classical Collectors\nMetadata | Frequency | Compression | Face"]
    Spec --> Reg["Append-Only EV Registry\n& Reliability Grading (MOD005–MOD006)"]
    Classic --> Reg
    Reg --> Fuse["Rule-Based Fusion &\n4D Calibrated Confidence (MOD007, MOD009)"]
    Fuse --> Dec["Pixel-Blind Decision Engine\nReal | Fake | Inconclusive | Unknown (MOD008)"]
    Dec --> Out["Consensus Grad-CAM, EV-Cited Reasoning\n& Case Reports (MOD010–MOD012, MOD015)"]
```

---

## Benchmark Summary

All three production specialists were trained under a fixed `224×224` input contract on the same leakage-verified split (`DS0001_PP0001_SPLIT0001`; 50,000 faces across 13 generators) with operating thresholds selected strictly on the validation set.

### In-Distribution Test Performance (`DS0001`, n = 7,505)

| Model ID | Experiment | Architecture | Val Threshold | ROC-AUC | PR-AUC | Balanced Acc | F1 | MCC | ECE |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `MODEL0001` | `EXP0001` | ResNet-50 | 0.395 | 0.926 | 0.935 | 0.848 | 0.844 | 0.698 | 0.052 |
| `MODEL0003` | `EXP0007` | EfficientNet-B4 | 0.516 | 0.825 | 0.842 | 0.743 | 0.722 | 0.491 | 0.027 |
| `MODEL0004` | `EXP0008` | ViT-B/16 | 0.491 | 0.975 | 0.977 | 0.915 | 0.914 | 0.831 | 0.021 |

### Cross-Dataset Domain-Shift Stress Tests (Frozen Thresholds)

| Model | `DS0002` DiFF (Fake, n=7,364) FNR | `DS0003` StyleGAN (n=20,000) ROC-AUC | `DS0004` Synthbuster (n=1,500) ROC-AUC | `DS0005` FairFace (Real, n=10,000) FPR |
|---|---:|---:|---:|---:|
| ResNet-50 (`MODEL0001`) | 50.2% | 0.901 | 0.517 | 82.6% |
| EfficientNet-B4 (`MODEL0003`) | 68.2% | 0.741 | 0.428 | 76.5% |
| ViT-B/16 (`MODEL0004`) | 64.0% | 0.989 | 0.610 | 62.5% |

Full metrics, 53-perturbation robustness curves, generator-holdout results (`EXP0002`), ablations (`EXP0003`–`EXP0006`), and paired bootstrap / exact McNemar statistics live in [`08_Evaluation/`](./08_Evaluation/README.md) and [`05_Models/model_registry.csv`](./05_Models/model_registry.csv).

---

## Quick Start

### 1. Provision Trained K=3 Weights (Optional for Full Neural Inference)

Trained `.pkl` exports (~507 MB total) are kept outside Git and verified by SHA-256 checksums. Without weights mounted, classical forensic collectors still execute and the pipeline degrades gracefully with structured `model_unavailable` evidence.

```bash
# Download from AWS S3 or Kaggle into ./models/ with SHA-256 verification
python 14_Deployment/scripts/download_models.py --dest ./models --source kaggle
```

Expected files in `./models/`:
- `MODEL0001_export.pkl` (ResNet-50, 99.8 MB)
- `MODEL0003_export.pkl` (EfficientNet-B4, 76.6 MB)
- `MODEL0004_export.pkl` (ViT-B/16, 330.6 MB)

### 2. Run with Docker Compose (Recommended)

```bash
cp 14_Deployment/.env.production.example 14_Deployment/.env.production
# Set DJANGO_SECRET_KEY in 14_Deployment/.env.production

docker compose -f 14_Deployment/docker-compose.yml \
  --env-file 14_Deployment/.env.production up -d --build

curl http://localhost/api/v1/health
```

The React frontend and Nginx reverse proxy listen on port `80` and route `/api/v1/` to the internal Gunicorn/Django container. For AWS EC2 + Let's Encrypt HTTPS setup, see [`14_Deployment/AWS_EC2_DEPLOYMENT_GUIDE.md`](./14_Deployment/AWS_EC2_DEPLOYMENT_GUIDE.md).

### 3. Local Development (Without Docker)

```bash
# Python environment (Python 3.11 or 3.12)
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r 13_Backend/requirements.txt
pip install -r 14_Deployment/requirements-ml.txt

# Environment files
cp 13_Backend/.env.example 13_Backend/.env
cp 12_Web/.env.example 12_Web/.env

# Terminal 1 — Django API (http://127.0.0.1:8000/api/v1)
python 13_Backend/manage.py runserver 127.0.0.1:8000

# Terminal 2 — React + Vite UI (http://localhost:5173)
cd 12_Web && npm ci && npm run dev
```

---

## REST API

All endpoints are versioned under `/api/v1/` and return normalized JSON envelopes without exposing raw stack traces. Full schemas live in [`16_Documentation/api_guide.md`](./16_Documentation/api_guide.md).

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/cases` | Create a new investigation case (`mode`: `k3` default or single-model) |
| `POST` | `/api/v1/cases/{id}/upload` | Upload image and trigger forensic pipeline |
| `GET` | `/api/v1/cases/{id}` | Retrieve case metadata and summary |
| `GET` | `/api/v1/cases/{id}/status` | Poll stage-by-stage investigation progress |
| `GET` | `/api/v1/cases/{id}/evidence` | List registered `EVxxxxxx` items and reliability grades |
| `GET` | `/api/v1/cases/{id}/decision` | Retrieve 4-way verdict, 4D confidence scores, and reasoning path |
| `GET` | `/api/v1/cases/{id}/explanation` | Retrieve consensus Grad-CAM data and `EV`-cited reasoning |
| `GET` | `/api/v1/cases/{id}/report` | Export case report (`json`, `markdown`, or `html`) |
| `GET` | `/api/v1/health` | Service liveness and registry/storage readiness checks |
| `GET` | `/api/v1/version` | Active model registry, thresholds, mounted weight status, and commit SHA |

---

## Verification & Tests

```bash
# Core 18-module forensic engine tests
python -m pytest 11_AI_Forensic_System/tests -q

# Django system check + REST API & K=3 integration tests
python 13_Backend/manage.py check
python -m pytest 13_Backend/tests -q

# Experiment config validator & automation tests
python -m pytest 17_Automation/tests -q

# Frontend Vitest suite + production Vite bundle check
cd 12_Web && npm test && npm run build

# Consolidated cross-tier runner (unit, API, frontend, live integration, UAT)
python 17_Automation/run_all_tests.py
```

### CI/CD Pipeline (GitHub Actions → AWS EC2)

- **Continuous Integration ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)):** Runs on every pull request and push to `main`, executing `11_AI_Forensic_System` pytest, Django checks and `13_Backend` pytest, `17_Automation` config validation, `12_Web` Vitest + Vite production build, and `docker compose config` validation.
- **Continuous Deployment ([`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)):** Automatically triggers on `main` after `CI` succeeds (or via manual `workflow_dispatch`), connects to AWS EC2 using encrypted GitHub Secrets (`EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`), preserves live Let's Encrypt HTTPS configuration, selectively rebuilds only changed containers (`frontend` / `backend`), prunes dangling images, and verifies live HTTPS `/api/v1/health` and `/api/v1/version`.

---

## Repository Layout

| Directory | Description |
|---|---|
| [`11_AI_Forensic_System/`](./11_AI_Forensic_System/README.md) | 18-module forensic core (`MOD001`–`MOD018`), collectors, fusion, calibration, decision, explainability, and reporting |
| [`12_Web/`](./12_Web/README.md) | React 18 + Vite + Tailwind web application (14 pages, 24 components, Vitest suite) |
| [`13_Backend/`](./13_Backend/README.md) | Django 5 + DRF API backend wrapping `11_AI_Forensic_System/pipeline.py` |
| [`14_Deployment/`](./14_Deployment/README.md) | Dockerfiles, `docker-compose.yml`, Nginx/TLS templates, Gunicorn config, EC2 bootstrap, and model downloader |
| [`03_Datasets/`](./03_Datasets/README.md) | Public benchmark metadata, licenses, validation/EDA reports, and leakage-verified split definitions (`DS0001`–`DS0005`) |
| [`04_Preprocessing/`](./04_Preprocessing/README.md) | Versioned preprocessing pipelines (`PP0001`–`PP0006`) and unit tests |
| [`05_Models/`](./05_Models/README.md) | Model registry (`model_registry.csv`), training standards, and model cards |
| [`06_Experiments/`](./06_Experiments/README.md) | Config-driven Kaggle GPU experiment definitions, logs, and metrics (`EXP0001`–`EXP0008`) |
| [`07_Checkpoints/`](./07_Checkpoints/README.md) | Checkpoint retention policy and SHA-256 export manifests |
| [`08_Evaluation/`](./08_Evaluation/README.md) | Calibration, robustness, cross-dataset generalization, holdout, ablation, and statistical test outputs |
| [`09_Figures/`](./09_Figures/README.md) & [`10_Tables/`](./10_Tables/README.md) | Deterministic figure rendering scripts, Draw.io architecture sources, and benchmark tables |
| [`02_Literature/`](./02_Literature/README.md) | Structured literature summaries, claims, research gaps, and searchable CSV indexes |
| [`16_Documentation/`](./16_Documentation/README.md) | Architecture, API, developer, user, installation, and test documentation |
| [`17_Automation/`](./17_Automation/README.md) | Reproducible training, evaluation, config validation, Kaggle sync, and cross-tier test runners |
| [`environment/`](./environment/README.md) | Pinned dependency manifests and Kaggle GPU lock versions |

---

## Documentation

- [System Architecture](./16_Documentation/architecture.md)
- [REST API Guide](./16_Documentation/api_guide.md)
- [AWS EC2 Production Deployment Guide](./14_Deployment/AWS_EC2_DEPLOYMENT_GUIDE.md)
- [Developer & Extension Guide](./16_Documentation/developer_guide.md)
- [Installation Guide](./16_Documentation/installation.md)
- [Contributing Guidelines](./CONTRIBUTING.md)

---

## License

Released under the [MIT License](./LICENSE).
Maintained by **Assaduzzaman** ([@isthisdeception](https://github.com/isthisdeception)).
