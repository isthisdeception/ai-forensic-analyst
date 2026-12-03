"""E4 calibration lookup (validation split). Separates prediction confidence from raw P(fake).

Supports the canonical EVAL0001 class-confidence table (MODEL0001) as well as per-experiment
validation calibration curves for multi-backbone specialists (MODEL0003/EXP0007, MODEL0004/EXP0008).
"""

from __future__ import annotations

import csv
import json
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

MODEL_EXPERIMENT_CALIBRATION: dict[str, tuple[str, str]] = {
    "MODEL0003": ("EXP0007", "EVAL0009"),
    "MODEL0004": ("EXP0008", "EVAL0010"),
}


@dataclass(frozen=True)
class ConfidenceBin:
    bin_id: int
    lower: float
    upper: float
    mean_confidence: float
    accuracy: float


@dataclass(frozen=True)
class CalibrationTable:
    evaluation_id: str
    split: str
    ece: float
    mce: float
    bins: tuple[ConfidenceBin, ...]
    mode: str = "class_confidence"  # "class_confidence" (EVAL0001) | "prob_positive" (EXP val_calibration)

    def calibrate(self, probability: float, threshold: float) -> tuple[float, dict]:
        """Map raw P(fake) and the recorded threshold to validation-calibrated prediction accuracy."""

        predicted_side = "positive_class" if probability >= threshold else "negative_class"
        raw_class_confidence = float(probability) if probability >= threshold else 1.0 - float(probability)
        lookup_val = float(probability) if self.mode == "prob_positive" else raw_class_confidence

        matched: ConfidenceBin | None = None
        for idx, entry in enumerate(self.bins):
            is_last = idx == len(self.bins) - 1
            if entry.lower <= lookup_val < entry.upper or (is_last and entry.lower <= lookup_val <= entry.upper):
                matched = entry
                break
        if matched is not None:
            if self.mode == "prob_positive":
                calibrated = matched.accuracy if predicted_side == "positive_class" else 1.0 - matched.accuracy
            else:
                calibrated = matched.accuracy
            bin_id: int | None = matched.bin_id
        else:
            calibrated = max(0.0, min(1.0, raw_class_confidence - self.ece))
            bin_id = None

        calibrated = round(max(0.0, min(1.0, calibrated)), 6)
        if calibrated == round(float(probability), 6):
            calibrated = round(max(0.0, calibrated - self.ece), 6)
        detail = {
            "evaluation_id": self.evaluation_id,
            "split": self.split,
            "predicted_side": predicted_side,
            "raw_fake_probability": round(float(probability), 6),
            "raw_class_confidence": round(raw_class_confidence, 6),
            "threshold": round(float(threshold), 6),
            "calibration_bin": bin_id,
            "calibrated_class_accuracy": calibrated,
            "ece": round(self.ece, 6),
        }
        return calibrated, detail


def load_calibration_table(
    config: dict,
    *,
    repo_root: Path = REPO_ROOT,
) -> CalibrationTable:
    cal = config.get("calibration", {})
    evaluation_id = str(cal.get("evaluation_id", "EVAL0001"))
    split = str(cal.get("split", "val"))
    dist_path = repo_root / str(cal.get("confidence_distribution_path", "08_Evaluation/EVAL0001/confidence_distribution.csv"))
    summary_path = repo_root / str(cal.get("calibration_summary_path", "08_Evaluation/EVAL0001/calibration_summary.csv"))

    ece = 0.050979
    mce = 0.153473
    if summary_path.is_file():
        with summary_path.open(encoding="utf-8", newline="") as handle:
            for row in csv.DictReader(handle):
                if row.get("split") == split:
                    ece = float(row["ece"])
                    mce = float(row["mce"])
                    break

    bins: list[ConfidenceBin] = []
    if dist_path.is_file():
        with dist_path.open(encoding="utf-8", newline="") as handle:
            for row in csv.DictReader(handle):
                if row.get("split") == split:
                    bins.append(
                        ConfidenceBin(
                            bin_id=int(row["bin"]),
                            lower=float(row["lower"]),
                            upper=float(row["upper"]),
                            mean_confidence=float(row["mean_confidence"]),
                            accuracy=float(row["accuracy"]),
                        )
                    )
    bins.sort(key=lambda item: (item.lower, item.upper))
    return CalibrationTable(
        evaluation_id=evaluation_id,
        split=split,
        ece=ece,
        mce=mce,
        bins=tuple(bins),
        mode="class_confidence",
    )


def load_model_calibration_table(
    model_id: str | None,
    default_table: CalibrationTable,
    *,
    repo_root: Path = REPO_ROOT,
) -> CalibrationTable:
    """Resolve model-specific validation calibration curve when available (falls back to `default_table`)."""

    if not model_id or model_id not in MODEL_EXPERIMENT_CALIBRATION:
        return default_table

    experiment_id, eval_id = MODEL_EXPERIMENT_CALIBRATION[model_id]
    metrics_dir = repo_root / "06_Experiments" / experiment_id / "metrics"
    cal_csv = metrics_dir / "val_calibration.csv"
    val_json = metrics_dir / "val_metrics.json"
    if not cal_csv.is_file():
        return default_table

    ece = default_table.ece
    if val_json.is_file():
        try:
            payload = json.loads(val_json.read_text(encoding="utf-8"))
            if "ece" in payload:
                ece = float(payload["ece"])
        except Exception:
            pass

    bins: list[ConfidenceBin] = []
    max_gap = 0.0
    with cal_csv.open(encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            mc = float(row["mean_confidence"])
            fp = float(row["fraction_positive"])
            max_gap = max(max_gap, abs(mc - fp))
            bins.append(
                ConfidenceBin(
                    bin_id=int(row["bin"]),
                    lower=float(row["lower"]),
                    upper=float(row["upper"]),
                    mean_confidence=mc,
                    accuracy=fp,
                )
            )
    if not bins:
        return default_table
    bins.sort(key=lambda item: (item.lower, item.upper))
    return CalibrationTable(
        evaluation_id=eval_id,
        split="val",
        ece=ece,
        mce=max_gap,
        bins=tuple(bins),
        mode="prob_positive",
    )
