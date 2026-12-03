"""End-to-end AI Forensic Analyst pipeline entrypoint (MOD001..MOD012, MOD015, MOD016)."""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

from audit import CaseRow, append_case_row, next_case_id
from confidence import ConfidenceResult, estimate_confidence
from decision import DecisionResult, decide_case
from evidence.collectors import builtin_collectors
from evidence.collectors.deep_learning_specialist import DeepLearningCollector
from evidence.collectors.deep_learning_specialist.collector import Predictor
from evidence.collectors.deep_learning_specialist.lookup import REPO
from evidence.collectors.explainability_input import ExplainabilityInputCollector
from evidence.item import SCHEMA_VERSION, EvidenceCollector
from evidence.layer import CollectionResult, run_collectors
from evidence.registry import register
from evidence.registry.writer import RegisterResult
from evidence.validation import ValidationConfig as EvidenceValidationConfig
from evidence.validation import validate_items
from evidence.validation.validate import ValidationResult as EvidenceValidationResult
from explainability import ExplanationResult, assemble_explanation
from failure_handling import FailureRecord, classify_failures, read_case_failures
from fusion import FusionResult, fuse_case
from image_validation import FaceCounter, ValidationConfig as ImageValidationConfig
from image_validation import ValidationResult as ImageValidationResult
from image_validation import validate_stored_input
from input_management import IntakeConfig, IntakeResult, receive_upload
from reasoning import ReasoningResult, compose_reasoning
from reports import ReportResult, VersionStamps, generate_report

PROGRESS_STAGES = (
    "Uploading",
    "Validating",
    "Detecting Face",
    "Running Analysis",
    "Collecting Evidence",
    "Evaluating Confidence",
    "Generating Explanation",
    "Preparing Report",
    "Complete",
)


@dataclass
class InvestigationResult:
    case_id: str
    status: str  # "completed" | "failed"
    stage_history: list[str] = field(default_factory=list)
    intake: IntakeResult | None = None
    image_validation: ImageValidationResult | None = None
    collection: CollectionResult | None = None
    registered: RegisterResult | None = None
    validated_evidence: EvidenceValidationResult | None = None
    fusion: FusionResult | None = None
    confidence: ConfidenceResult | None = None
    decision: DecisionResult | None = None
    explanation: ExplanationResult | None = None
    reasoning: ReasoningResult | None = None
    report: ReportResult | None = None
    case_row: CaseRow | None = None
    failures: list[FailureRecord] = field(default_factory=list)
    execution_time_seconds: float = 0.0


def _merge_grad_cam_maps(maps: list[dict]) -> tuple[dict | None, str | None]:
    """Combine one or more Policy A.9 numeric Grad-CAM grids into a single data-only payload."""

    valid = [m for m in maps if isinstance(m, dict) and isinstance(m.get("values"), list) and m.get("values")]
    if not valid:
        return None, None
    if len(valid) == 1:
        only = dict(valid[0])
        return only, str(only.get("model_id") or "") or None

    rows = len(valid[0]["values"])
    cols = len(valid[0]["values"][0])
    compatible = [
        m for m in valid
        if len(m["values"]) == rows and all(isinstance(r, list) and len(r) == cols for r in m["values"])
    ]
    if not compatible:
        only = dict(valid[0])
        return only, str(only.get("model_id") or "") or None

    mean_grid: list[list[float]] = []
    best_r, best_c, best_val = 0, 0, -1.0
    total = 0.0
    for r in range(rows):
        row_vals: list[float] = []
        for c in range(cols):
            val = round(sum(float(m["values"][r][c]) for m in compatible) / len(compatible), 4)
            row_vals.append(val)
            total += val
            if val > best_val:
                best_val, best_r, best_c = val, r, c
        mean_grid.append(row_vals)

    flat = [v for row in mean_grid for v in row]
    model_ids = [str(m.get("model_id") or f"specialist_{idx}") for idx, m in enumerate(compatible)]
    return {
        "mode": "multi_specialist_consensus",
        "grid_rows": rows,
        "grid_cols": cols,
        "target_side": "positive_class",
        "min": round(min(flat), 4),
        "max": round(max(flat), 4),
        "mean": round(total / max(1, len(flat)), 4),
        "hotspot": {"row": best_r, "col": best_c, "value": round(best_val, 4)},
        "values": mean_grid,
        "specialists": {str(m.get("model_id") or f"specialist_{idx}"): m for idx, m in enumerate(compatible)},
    }, "+".join(model_ids)


class _DeferredGradCamCollector:
    """Forwards Policy A.9 numeric Grad-CAM data emitted by specialist collectors into `explainability_input`."""

    evidence_type = "explainability_input"

    def __init__(self, dl_collectors: list[DeepLearningCollector]) -> None:
        self._dl_collectors = dl_collectors

    def collect(self, context):
        maps = [c.last_grad_cam for c in self._dl_collectors if c.last_grad_cam is not None]
        merged, merged_model_id = _merge_grad_cam_maps(maps)
        return ExplainabilityInputCollector(
            method="grad_cam",
            map_data=merged,
            model_id=merged_model_id,
        ).collect(context)


def run_investigation(
    *,
    filename: str,
    data: bytes,
    storage_root: Path,
    evidence_registry_path: Path,
    case_registry_path: Path,
    face_counter: FaceCounter,
    case_id: str = "",
    model_id: str = "MODEL0001",
    specialist_model_ids: tuple[str, ...] | list[str] | None = None,
    predictor: Predictor | dict[str, Predictor] | None = None,
    artifact_root: Path | None = None,
    device: str = "cpu",
    detector_timeout_seconds: float | None = None,
    extra_collectors: list[EvidenceCollector] | None = None,
    collectors_override: list[EvidenceCollector] | None = None,
    strategy_id: str | None = None,
    intake_config: IntakeConfig | None = None,
    intake_result: IntakeResult | None = None,
    stage_callback: Callable[[str, list[str]], None] | None = None,
    image_validation_config: ImageValidationConfig | None = None,
    evidence_validation_config: EvidenceValidationConfig | None = None,
    version_stamps: VersionStamps | dict | None = None,
    configuration_id: str = "rule_based/e4_calibrated_v1",
    repo_root: Path = REPO,
) -> InvestigationResult:
    """Run one forensic investigation end-to-end and append the immutable case audit row."""

    started = time.perf_counter()
    resolved_case_id = case_id or next_case_id(case_registry_path)
    out = InvestigationResult(case_id=resolved_case_id, status="failed")

    def finalize_failed(input_id: str = "", ev_ids: list[str] | None = None) -> InvestigationResult:
        elapsed = time.perf_counter() - started
        out.execution_time_seconds = elapsed
        all_failures = read_case_failures(storage_root, resolved_case_id)
        out.failures = all_failures
        err_ids, warn_ids = classify_failures(all_failures)
        audit_res = append_case_row(
            case_registry_path,
            case_id=resolved_case_id,
            input_id=input_id,
            evidence_ids=ev_ids or [],
            decision="",
            model_id=model_id,
            version=SCHEMA_VERSION,
            configuration=configuration_id,
            execution_time_seconds=elapsed,
            errors=err_ids,
            warnings=warn_ids,
            status="failed",
            storage_root=storage_root,
        )
        out.case_row = audit_res.row
        return out

    def mark_stage(label: str) -> None:
        out.stage_history.append(label)
        if stage_callback is not None:
            stage_callback(label, list(out.stage_history))

    # 1. MOD001 — Input Management
    mark_stage("Uploading")
    intake_res = intake_result or receive_upload(
        case_id=resolved_case_id,
        filename=filename,
        data=data,
        storage_root=storage_root,
        config=intake_config,
    )
    out.intake = intake_res
    input_id = str(intake_res.metadata.get("input_id") or "")
    if not intake_res.accepted:
        return finalize_failed(input_id=input_id)

    input_dir = storage_root / resolved_case_id / input_id

    # 2. MOD002 — Image Validation (includes face gate)
    mark_stage("Validating")
    mark_stage("Detecting Face")
    img_val = validate_stored_input(
        input_dir,
        face_counter,
        storage_root=storage_root,
        config=image_validation_config,
    )
    out.image_validation = img_val
    if not img_val.passed:
        return finalize_failed(input_id=input_id)

    # 3. MOD003 + MOD004 — Evidence Collection & Deep Learning Specialist(s)
    mark_stage("Running Analysis")
    mark_stage("Collecting Evidence")
    resolved_specialists = (
        tuple(dict.fromkeys(m.strip() for m in specialist_model_ids if m and m.strip()))
        if specialist_model_ids
        else (model_id,)
    )
    if not resolved_specialists:
        resolved_specialists = (model_id,)
    effective_ev_val_config = evidence_validation_config
    if effective_ev_val_config is None and len(resolved_specialists) > 1:
        effective_ev_val_config = EvidenceValidationConfig.calibrated_artifact_val()

    if collectors_override is not None:
        collector_list = list(collectors_override)
    else:
        builtins = builtin_collectors(face_counter)
        base_collectors = [c for name, c in builtins.items() if name != "explainability_input"]
        dl_collectors: list[DeepLearningCollector] = []
        for mid in resolved_specialists:
            spec_predictor = predictor.get(mid) if isinstance(predictor, dict) else predictor
            dl_collectors.append(
                DeepLearningCollector(
                    mid,
                    repo=repo_root,
                    predictor=spec_predictor,
                    artifact_root=artifact_root,
                    timeout_seconds=detector_timeout_seconds,
                    device=device,
                )
            )
        collector_list = [*base_collectors, *dl_collectors, _DeferredGradCamCollector(dl_collectors)]
        if extra_collectors:
            collector_list.extend(extra_collectors)

    coll_res = run_collectors(input_dir, storage_root, collector_list)
    out.collection = coll_res

    # 4. MOD005 + MOD006 — Evidence Registration & Validation
    reg_res = register(
        coll_res.items,
        evidence_registry_path,
        storage_root=storage_root,
        case_id=resolved_case_id,
    )
    out.registered = reg_res
    collector_ev_ids = [item.evidence_id for item in reg_res.items if item.evidence_id]
    val_res = validate_items(
        evidence_registry_path,
        collector_ev_ids,
        storage_root=storage_root,
        case_id=resolved_case_id,
        config=effective_ev_val_config,
    )
    out.validated_evidence = val_res
    validated_collector_ids = [item.evidence_id for item in val_res.items if item.evidence_id]

    # 5. MOD007 — Evidence Fusion
    prior_failures_before_conf = len(read_case_failures(storage_root, resolved_case_id))
    fus_res = fuse_case(
        evidence_registry_path,
        validated_collector_ids,
        case_id=resolved_case_id,
        strategy_id=strategy_id,
        storage_root=storage_root,
        validation_config=effective_ev_val_config,
    )
    out.fusion = fus_res
    if fus_res.failures or fus_res.validated is None or fus_res.fused is None:
        return finalize_failed(input_id=input_id, ev_ids=[*collector_ev_ids, *validated_collector_ids])

    # 6. MOD009 — Confidence Estimation
    mark_stage("Evaluating Confidence")
    conf_res = estimate_confidence(
        evidence_registry_path,
        [*validated_collector_ids, fus_res.validated.evidence_id],
        case_id=resolved_case_id,
        storage_root=storage_root,
        failure_count=prior_failures_before_conf,
        repo_root=repo_root,
        validation_config=effective_ev_val_config,
    )
    out.confidence = conf_res
    if conf_res.failures or conf_res.validated is None or conf_res.confidence_item is None:
        return finalize_failed(
            input_id=input_id,
            ev_ids=[
                *collector_ev_ids,
                *validated_collector_ids,
                fus_res.fused.evidence_id,
                fus_res.validated.evidence_id,
            ],
        )

    all_case_ev_ids = [
        *collector_ev_ids,
        *validated_collector_ids,
        fus_res.fused.evidence_id,
        fus_res.validated.evidence_id,
        conf_res.confidence_item.evidence_id,
        conf_res.validated.evidence_id,
    ]
    validated_case_ev_ids = [
        *validated_collector_ids,
        fus_res.validated.evidence_id,
        conf_res.validated.evidence_id,
    ]

    # 7. MOD008 — Decision Engine
    dec_res = decide_case(
        evidence_registry_path,
        case_id=resolved_case_id,
        fused_evidence_id=fus_res.validated.evidence_id,
        confidence_evidence_id=conf_res.validated.evidence_id,
        storage_root=storage_root,
    )
    out.decision = dec_res
    if dec_res.failures or dec_res.record is None:
        return finalize_failed(input_id=input_id, ev_ids=all_case_ev_ids)

    # 8. MOD010 + MOD011 — Explainability & Forensic Reasoning
    mark_stage("Generating Explanation")
    expl_res = assemble_explanation(
        evidence_registry_path,
        validated_collector_ids,
        case_id=resolved_case_id,
        storage_root=storage_root,
    )
    out.explanation = expl_res
    if expl_res.failures or expl_res.record is None:
        return finalize_failed(input_id=input_id, ev_ids=all_case_ev_ids)

    reas_res = compose_reasoning(
        evidence_registry_path,
        validated_case_ev_ids,
        case_id=resolved_case_id,
        storage_root=storage_root,
    )
    out.reasoning = reas_res
    if reas_res.failures or reas_res.record is None:
        return finalize_failed(input_id=input_id, ev_ids=all_case_ev_ids)

    # 9. MOD012 — Report Generator
    mark_stage("Preparing Report")
    elapsed = time.perf_counter() - started
    all_failures = read_case_failures(storage_root, resolved_case_id)
    err_ids, warn_ids = classify_failures(all_failures)

    rep_res = generate_report(
        evidence_registry_path,
        case_id=resolved_case_id,
        input_dir=input_dir,
        evidence_ids=all_case_ev_ids,
        version_stamps=version_stamps,
        execution_stats={
            "execution_time_seconds": round(elapsed, 4),
            "error_count": len(err_ids),
            "warning_count": len(warn_ids),
        },
        storage_root=storage_root,
        repo_root=repo_root,
    )
    out.report = rep_res
    if rep_res.failures or rep_res.report is None:
        return finalize_failed(input_id=input_id, ev_ids=all_case_ev_ids)

    # 10. MOD015 — Audit Trail
    elapsed = time.perf_counter() - started
    out.execution_time_seconds = elapsed
    all_failures = read_case_failures(storage_root, resolved_case_id)
    out.failures = all_failures
    err_ids, warn_ids = classify_failures(all_failures)
    audit_res = append_case_row(
        case_registry_path,
        case_id=resolved_case_id,
        input_id=input_id,
        evidence_ids=all_case_ev_ids,
        decision=dec_res.record.decision,
        model_id=rep_res.report.version_stamps.model_id,
        version=rep_res.report.version_stamps.system_version,
        configuration=configuration_id,
        execution_time_seconds=elapsed,
        errors=err_ids,
        warnings=warn_ids,
        status="completed",
        storage_root=storage_root,
    )
    out.case_row = audit_res.row
    if audit_res.failures or audit_res.row is None:
        out.status = "failed"
        out.failures = read_case_failures(storage_root, resolved_case_id)
        return out

    mark_stage("Complete")
    out.status = "completed"
    return out
