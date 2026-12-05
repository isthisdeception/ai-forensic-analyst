# 06_Experiments

**Purpose:** One folder per experiment (EXPxxxx). Never mix experiments.

## Contents
One isolated directory per experiment (`EXP0001`–`EXP0008`) containing validated `config.yaml`, experiment README, epoch/training logs, evaluation metrics, prediction manifests, and checkpoint references.

## Key Files
- `experiment_registry.csv` — master index of experiments, datasets, splits, and status
- `EXPxxxx/config.yaml` — immutable experiment configuration validated prior to training
- `EXPxxxx/metrics/` — validation and test metrics consumed by `08_Evaluation/` and the runtime forensic backend
