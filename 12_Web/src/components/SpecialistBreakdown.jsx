import React from "react";
import { Link } from "react-router-dom";
import { Card } from "./Card.jsx";
import { StatusBadge } from "./StatusBadge.jsx";

const PARADIGM_META = {
  MODEL0001: { label: "ResNet-50", paradigm: "CNN Residual", exp: "EXP0001" },
  MODEL0003: { label: "EfficientNet-B4", paradigm: "CNN Compound", exp: "EXP0007" },
  MODEL0004: { label: "ViT-B/16", paradigm: "Vision Transformer", exp: "EXP0008" },
};

export function SpecialistBreakdown({ evidenceItems = [], caseId }) {
  const dlItems = (evidenceItems || []).filter(
    (item) =>
      item.evidence_type === "deep_learning_prediction" &&
      item.source_module === "MOD006"
  );

  if (dlItems.length === 0) return null;

  const parsed = dlItems.map((item) => {
    const proc = item.processed_output || {};
    const raw = item.raw_output || {};
    const modelId = proc.model_id || raw.model_id || "MODEL0001";
    const meta = PARADIGM_META[modelId] || {
      label: raw.architecture || modelId,
      paradigm: "Specialist",
      exp: raw.experiment_id || "—",
    };
    const prob = typeof proc.value === "number" ? proc.value : null;
    const threshold = typeof proc.threshold === "number" ? proc.threshold : 0.5;
    const side = prob === null ? "unknown" : prob >= threshold ? "positive_class" : "negative_class";
    const latencyMs =
      typeof proc.execution_time_seconds === "number"
        ? Math.round(proc.execution_time_seconds * 1000)
        : null;
    return {
      evidenceId: item.evidence_id,
      modelId,
      architecture: raw.architecture || meta.label,
      paradigm: meta.paradigm,
      experimentId: raw.experiment_id || meta.exp,
      prob,
      threshold,
      side,
      quality: item.quality || "unknown",
      latencyMs,
    };
  });

  const sides = new Set(parsed.map((p) => p.side).filter((s) => s !== "unknown"));
  const contested = sides.size > 1;
  const isMulti = parsed.length > 1;

  return (
    <Card
      title={`Deep-Learning Specialist Breakdown (MOD004 — K=${parsed.length})`}
      subtitle={
        isMulti
          ? "Cross-paradigm specialist probabilities evaluated against each model's frozen validation threshold"
          : "Single-specialist probability evaluated against its frozen validation threshold (never a bare verdict)"
      }
      actions={
        isMulti ? (
          <StatusBadge
            label={contested ? "Cross-Paradigm Disagreement" : `K=${parsed.length} Unanimous`}
            tone={contested ? "Inconclusive" : "completed"}
          />
        ) : null
      }
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {parsed.map((spec) => {
          const pct = spec.prob !== null ? Math.round(spec.prob * 1000) / 10 : null;
          const threshPct = Math.round(spec.threshold * 1000) / 10;
          const isPositive = spec.side === "positive_class";
          return (
            <div
              key={spec.evidenceId}
              data-testid={`specialist-card-${spec.modelId}`}
              className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 transition-colors hover:border-slate-700"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-sky-400">{spec.modelId}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                      {spec.paradigm}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-slate-100">{spec.architecture}</p>
                </div>
                <StatusBadge label={spec.quality} tone={spec.quality} />
              </div>

              <div className="mt-3">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-slate-400">Raw P(synthetic)</span>
                  <span className="font-mono text-sm font-bold text-slate-100">
                    {pct !== null ? `${pct.toFixed(1)}%` : "—"}
                  </span>
                </div>
                <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isPositive ? "bg-rose-500" : "bg-emerald-500"
                    }`}
                    style={{ width: `${pct !== null ? Math.min(100, Math.max(2, pct)) : 0}%` }}
                  />
                  <div
                    title={`Frozen validation threshold τ = ${spec.threshold.toFixed(3)}`}
                    className="absolute bottom-0 top-0 w-0.5 bg-amber-300"
                    style={{ left: `${threshPct}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    Threshold τ = <span className="font-mono text-amber-300">{spec.threshold.toFixed(3)}</span>
                  </span>
                  <span className="font-mono text-slate-300">
                    {isPositive ? "Above τ (positive)" : "Below τ (negative)"}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                <Link
                  to={`/cases/${caseId}/evidence`}
                  className="font-mono text-sky-300 hover:underline"
                >
                  {spec.evidenceId}
                </Link>
                <span className="font-mono">
                  {spec.latencyMs !== null ? `${spec.latencyMs} ms` : spec.experimentId}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
