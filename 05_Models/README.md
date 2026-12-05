# 05_Models

**Purpose:** Model definitions, the Model Registry, and exported inference models.

## Contents
Architecture definitions, model registries, model cards, export pointers.  
FastAI dataset-prep defaults (STEP-029 / Phase D13): `config/fastai_dataset.yaml`.  
FastAI training standard (STEP-034 / Phase M3): `FASTAI_TRAINING_STANDARD.md`.  
Training pipeline package (STEP-036 / Phase M6): `17_Automation/training/` — `run_experiment(config.yaml)` produces checkpoints, `export.pkl`, `weights.pth`, predictions, metrics, and learning-curve data under `06_Experiments/EXPxxxx/`.  
Registered K=3 specialist models in `model_registry.csv`: `MODEL0001` (ResNet-50, `EXP0001`), `MODEL0003` (EfficientNet-B4, `EXP0007`), and `MODEL0004` (ViT-B/16, `EXP0008`), plus generator-holdout and ablation checkpoints (`MODEL0008`–`MODEL0012`). Binary `.pkl` / `.pth` weights stay outside Git and are provisioned via `14_Deployment/scripts/download_models.py` with SHA-256 verification.

## Key Artifacts
- `model_registry.csv` — canonical model inventory, metrics, thresholds, and artifact pointers
- `candidate_models.csv` — candidate backbone evaluation catalog
- `baseline_plan.md` & `FASTAI_TRAINING_STANDARD.md` — training protocol and fairness contract
- `MODEL0001_model_card.md` — baseline model card
