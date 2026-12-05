import React from "react";
import { Link } from "react-router-dom";
import { getModelMeta, humanizeQuality } from "../utils/humanize.js";
import { Card } from "./Card.jsx";
import { StatusBadge } from "./StatusBadge.jsx";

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
    const meta = getModelMeta(modelId, raw.architecture);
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
      architecture: raw.architecture || meta.name,
      role: meta.role,
      experimentId: raw.experiment_id || meta.experimentId,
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
      title={`AI Detector Results (${parsed.length} ${parsed.length === 1 ? "Model" : "Models"})`}
      subtitle={
        isMulti
          ? "Each AI model independently scores how likely the image is AI-generated; disagreement triggers an Inconclusive safety verdict"
          : "AI detector score evaluated against its calibrated threshold and combined with image forensic checks"
      }
      actions={
        isMulti ? (
          <StatusBadge
            label={contested ? "Models Disagreed" : `All ${parsed.length} Models Agreed`}
            tone={contested ? "Inconclusive" : "completed"}
          />
        ) : null
      }
    >
      <div className={`grid grid-cols-1 gap-4 ${parsed.length > 1 ? "md:grid-cols-3" : "md:grid-cols-1"}`}>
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
                  <p className="text-sm font-bold text-slate-100">{spec.architecture}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{spec.role}</p>
                </div>
                <StatusBadge label={humanizeQuality(spec.quality)} tone={spec.quality} />
              </div>

              <div className="mt-3">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-slate-400">AI-Generated Score</span>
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
                    title={`Decision cutoff: ${threshPct.toFixed(1)}%`}
                    className="absolute bottom-0 top-0 w-0.5 bg-amber-300"
                    style={{ left: `${threshPct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Cutoff: {threshPct.toFixed(1)}%</span>
                  <span
                    className={`font-semibold ${
                      isPositive ? "text-rose-400" : "text-emerald-400"
                    }`}
                  >
                    {isPositive ? "Leans AI-Generated" : "Leans Authentic"}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                <Link
                  to={`/cases/${caseId}/evidence`}
                  className="text-sky-400 hover:underline"
                >
                  View check details →
                </Link>
                <span className="font-mono">
                  {spec.latencyMs !== null ? `${spec.latencyMs} ms` : spec.architecture}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
