# 09_Figures

**Purpose:** Every figure used anywhere plus its specification and generation provenance.

## Contents
Figure specifications (`specs/`), deterministic Matplotlib rendering scripts (`scripts/render_figures.py`), Draw.io architecture diagrams (`diagrams/`), and exported vector/raster assets (`assets/`).

## STEP-023 / Phase D7 figure specs (data only)
| FIG ID | Topic | Data path |
|--------|-------|-----------|
| FIG0001 | DS0001 class balance | `03_Datasets/reports/eda_class_distribution.csv` |
| FIG0002 | DS0001 generator mix | `eda_generator_distribution.csv` |
| FIG0003 | DS0002 generator × condition | `eda_generator_distribution.csv` |
| FIG0004 | DS0003 class balance | `eda_class_distribution.csv` |
| FIG0005 | DS0004 generator mix | `eda_generator_distribution.csv` |
| FIG0006 | DS0005 race demographics | `eda_demographic_distribution.csv` |
| FIG0007 | Resolution comparison | `eda_resolution_distribution.csv` |
| FIG0008 | Brightness comparison | `eda_brightness_stats.csv` |
| FIG0009 | Contrast comparison | `eda_contrast_stats.csv` |
| FIG0010 | Compression / format | `eda_compression_stats.csv` |

## STEP-044 / Phases E4–E5 figure specs (data only)
| FIG ID | Topic | Data path |
|--------|-------|-----------|
| FIG0011 | Reliability diagram (EVAL0001 test) | `08_Evaluation/EVAL0001/reliability.csv` |
| FIG0012 | Confidence distribution vs accuracy | `08_Evaluation/EVAL0001/confidence_distribution.csv` |
| FIG0013 | Threshold trade-off with operating points | `08_Evaluation/EVAL0001/threshold_sweep.csv`, `operating_points.csv` |

## STEP-045 / Phases E6, E12 figure specs (data only)
| FIG ID | Topic | Data path |
|--------|-------|-----------|
| FIG0014 | Confusion matrix (EVAL0001 test) | `08_Evaluation/EVAL0001/confusion_matrix.csv` |
| FIG0015 | Error rate by generator and real source | `08_Evaluation/EVAL0001/error_by_group.csv` |

## STEP-046 / Phase E7 figure specs (data only)
| FIG ID | Topic | Data path |
|--------|-------|-----------|
| FIG0016 | Robustness curves per perturbation | `08_Evaluation/EVAL0001/robustness/robustness_metrics.csv` |
| FIG0017 | Δ error rate by group at worst level | `08_Evaluation/EVAL0001/robustness/robustness_by_group.csv` |

## STEP-047 / Phases E8–E9 figure specs (data only)
| FIG ID | Topic | Data path |
|--------|-------|-----------|
| FIG0018 | Cross-dataset error rates (MODEL0001) | `08_Evaluation/EVAL0001/generalization/cross_dataset_metrics.csv` |
| FIG0019 | Unseen vs seen generator detection (MODEL0008) | `08_Evaluation/EVAL0002/unseen_generator/unseen_detection.csv` |

## STEP-048 / Phase E10 figure spec (data only)
| FIG ID | Topic | Data path |
|--------|-------|-----------|
| FIG0020 | Ablation chart against seed noise | `08_Evaluation/ablations/ablation_results.csv` |

## STEP-050 / Phase E17 figure specs (data only)
| FIG ID | Topic | Data path |
|--------|-------|-----------|
| FIG0021 | ROC curves, fair runs, test split | `08_Evaluation/EXP0001/roc_curve.csv` (and EXP0003–EXP0006) |
| FIG0022 | Precision-recall curves, same runs | `08_Evaluation/EXP0001/pr_curve.csv` (and EXP0003–EXP0006) |
| FIG0023 | Metric comparison | `08_Evaluation/comparison_tables.csv` |
| FIG0024 | EXP0001 validation ROC-AUC | `06_Experiments/EXP0001/logs/EXP0001_epochs.csv` |
| FIG0025 | EXP0001 train and validation loss | `06_Experiments/EXP0001/logs/EXP0001_epochs.csv` |

## STEP-071 / Publication Architecture & Methodology Diagrams (Draw.io sources in `09_Figures/diagrams/`)
| FIG ID | Topic | Source Diagram |
|--------|-------|----------------|
| FIG0026 | End-to-end research & evaluation methodology pipeline | `09_Figures/diagrams/FIG0026.drawio` |
| FIG0027 | 18-module AI Forensic Analyst architecture & trust boundaries | `09_Figures/diagrams/FIG0027.drawio` |
| FIG0028 | Evidence fusion, 4D E4 confidence & 4-way decision logic (Journal Fig. 1) | `09_Figures/diagrams/FIG0028.drawio` |
| FIG0029 | Three-tier full-stack web architecture (`12_Web` ↔ `13_Backend` ↔ Core) | `09_Figures/diagrams/FIG0029.drawio` |
| FIG0030 | Reproducible FastAI training, SHA-256 checkpointing & Policy A.6 sync | `09_Figures/diagrams/FIG0030.drawio` |

Specs live in `09_Figures/specs/`. Rendering instructions: `09_Figures/FIGURE_RENDERING_RUNBOOK.md`. All quantitative plots are rendered deterministically from verified CSV artifacts.
