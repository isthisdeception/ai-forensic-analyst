"""Version provenance resolver (`GET /version`). Does not load a case or model weights (`MOD013_spec.md`)."""

from __future__ import annotations

from typing import Any

from apps.core.config import BackendConfig, ensure_forensic_sys_path

ensure_forensic_sys_path()
from confidence import load_confidence_config  # noqa: E402
from evidence.collectors.deep_learning_specialist.fastai_export import cached_predictor_filenames  # noqa: E402
from evidence.collectors.deep_learning_specialist.lookup import RegistryError, export_filename, lookup_model  # noqa: E402
from evidence.item import SCHEMA_VERSION, clock  # noqa: E402
from fusion import load_config as load_fusion_config  # noqa: E402
from reports import resolve_version_stamps  # noqa: E402

API_VERSION = "0.1.0"


def _inspect_specialist_models(config: BackendConfig) -> list[dict[str, Any]]:
    """Inspect registered specialist models on disk/cache without loading any weights."""

    cached = set(cached_predictor_filenames())
    inspected: list[dict[str, Any]] = []
    seen: set[str] = set()
    for mid in (*config.specialist_model_ids, config.model_id):
        if mid in seen:
            continue
        seen.add(mid)
        try:
            reg = lookup_model(config.repo_root, mid)
            fname = export_filename(reg.export_pointer)
        except RegistryError:
            continue
        present = bool(config.artifact_root and (config.artifact_root / fname).is_file())
        inspected.append(
            {
                "model_id": reg.model_id,
                "experiment_id": reg.experiment_id,
                "architecture": reg.architecture,
                "threshold": reg.threshold,
                "export_filename": fname,
                "artifact_present": present,
                "cached_in_memory": fname in cached,
            }
        )
    return inspected


def get_version_info(config: BackendConfig) -> dict[str, Any]:
    """Return full version provenance from `11_AI_Forensic_System` and `05_Models/model_registry.csv`."""

    stamps = resolve_version_stamps(
        config.model_id,
        system_version=SCHEMA_VERSION,
        repo_root=config.repo_root,
    )
    fusion_strategy_id, _ = load_fusion_config()
    conf_settings = load_confidence_config()
    return {
        "system_version": stamps.system_version,
        "api_version": API_VERSION,
        "model_id": stamps.model_id,
        "model_version": stamps.model_version,
        "dataset_id": stamps.dataset_id,
        "experiment_id": stamps.experiment_id,
        "git_commit": stamps.git_commit,
        "fusion_strategy_id": fusion_strategy_id,
        "confidence_formula_id": str(conf_settings.get("formula_id", "e4_calibrated_v1")),
        "default_analysis_mode": config.default_analysis_mode,
        "default_specialist_models": list(config.specialist_model_ids),
        "available_models": _inspect_specialist_models(config),
        "timestamp": clock(),
    }
