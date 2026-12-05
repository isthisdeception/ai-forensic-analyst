# Changelog

All notable changes to **AI Forensic Analyst** are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **K=3 Cross-Paradigm Specialist Ensemble:** Added `MODEL0003` (EfficientNet-B4, `EXP0007`) and `MODEL0004` (ViT-B/16, `EXP0008`) alongside `MODEL0001` (ResNet-50, `EXP0001`), with 3-model consensus Grad-CAM heatmaps and cross-paradigm disagreement abstention.
- **Production AWS EC2 & HTTPS Deployment (`14_Deployment/`):** Added multi-stage Docker images (`Dockerfile.backend`, `Dockerfile.frontend`), `docker-compose.yml`, Gunicorn/Nginx reverse proxy configs, Let's Encrypt TLS automation, and SHA-256 verified model provisioning (`download_models.py`), deployed live at `https://ai-forensic-analyst.site`.
- **Web UX & Metadata:** Redesigned frontend summaries for non-technical readers with collapsible technical audit drawers (`TechnicalDetailsDrawer`), custom brand favicon suite, web manifest, and `1200x630` Open Graph preview card.

### Fixed
- **Cross-Platform Model Loading:** Resolved Python 3.11/3.12 `pathlib` and `plum-dispatch` unpickling incompatibilities for Kaggle-exported FastAI `.pkl` artifacts, and unified deterministic PyTorch RGB/ImageNet preprocessing.

## [1.0.0] - 2026-11-22

### Added
- **Benchmark & Preprocessing (`03_Datasets/`, `04_Preprocessing/`):** Five-corpus public evaluation suite (`DS0001`–`DS0005`), six versioned preprocessing pipelines (`PP0001`–`PP0006`), and leakage-verified grouped / leave-one-generator-out splits (`SPLIT0001`–`SPLIT0002`).
- **Model Training & Evaluation (`05_Models/`–`08_Evaluation/`):** Config-driven training and 18-phase evaluation covering calibration (ECE/Brier), validation-only operating points, 53-perturbation robustness stress tests, 4-corpus cross-dataset generalization, generator holdout (`stable_diffusion`), and ablations (`EXP0001`–`EXP0006`).
- **18-Module Forensic Core (`11_AI_Forensic_System/`):** Isolated specialist collectors (`MOD003`–`MOD004`), append-only evidence registry (`MOD005`), non-destructive reliability grading (`MOD006`), pluggable rule-based fusion (`MOD007`), four-dimensional calibrated confidence (`MOD009`), image-blind 4-way Decision Engine (`MOD008`), data-only explainability (`MOD010`), evidence-cited reasoning (`MOD011`), structured case reports (`MOD012`), audit trail (`MOD015`), and canonical failure handling (`MOD016`).
- **REST API & Web Platform (`13_Backend/`, `12_Web/`):** Seven-app Django/DRF REST API (`10` endpoints under `/api/v1/`) and 14-page React + Vite + Tailwind frontend with cross-tier unit, integration, and UAT test suites (`17_Automation/run_all_tests.py`).
