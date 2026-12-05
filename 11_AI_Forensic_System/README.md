# 11_AI_Forensic_System

Core 18-module forensic inference, evidence registration, reliability validation, fusion, calibrated confidence, decision, explainability, reasoning, and reporting engine.

## Pipeline Architecture

1. **Input & Validation (`input_management/`, `image_validation/` — `MOD001`–`MOD002`)**
   Ingests uploaded images, records SHA-256 and file metadata, and enforces format/integrity checks before downstream analysis.
2. **Evidence Collection (`evidence/collectors/`, `evidence/layer.py` — `MOD003`–`MOD004`)**
   Runs independent classical forensic collectors (metadata/EXIF, image statistics, face detection/quality, frequency spectrum, JPEG compression, color, texture, explainability maps) alongside the **K=3 Deep Learning Specialist Ensemble** (`MODEL0001` ResNet-50, `MODEL0003` EfficientNet-B4, `MODEL0004` ViT-B/16).
3. **Immutable Registry & Reliability Validation (`evidence/registry/`, `evidence/validation/` — `MOD005`–`MOD006`)**
   Appends immutable `EVxxxxxx` rows and attaches non-destructive reliability grades without mutating raw collector observations.
4. **Fusion & 4D Confidence (`fusion/`, `confidence/` — `MOD007`, `MOD009`)**
   Combines validated evidence via pluggable `FusionStrategy` (`rule_based` default) and computes four validation-calibrated confidence dimensions (`prediction`, `evidence`, `system`, `decision`).
5. **Isolated Decision Engine (`decision/` — `MOD008`)**
   Reads only validated fusion and confidence records (never raw pixels) to issue a 4-way verdict: `Real`, `Fake`, `Inconclusive`, or `Unknown`.
6. **Explainability, Reasoning & Reports (`explainability/`, `reasoning/`, `reports/`, `audit/`, `failure_handling/` — `MOD010`–`MOD012`, `MOD015`–`MOD018`)**
   Produces data-only consensus Grad-CAM maps (`explanation.json`), `EV`-cited reasoning statements (`reasoning.json`), JSON/Markdown/HTML case reports, immutable `CASExxxxxx` audit rows, and structured failure envelopes.

## Running Tests

```bash
cd 11_AI_Forensic_System
python -m pytest -q
```

See [`architecture.md`](./architecture.md) and [`specs/interfaces.md`](./specs/interfaces.md) for module contracts and extension interfaces.
