import React from "react";
import { Link } from "react-router-dom";
import { PROGRESS_STAGES } from "../api/index.js";
import { Button, Card, MetricCard, StatusBadge, VersionBadge } from "../components/index.js";
import { useSystem } from "../context/SystemContext.jsx";

const DEFAULT_ROSTER = [
  { model_id: "MODEL0001", architecture: "ResNet-50", experiment_id: "EXP0001", threshold: 0.395 },
  { model_id: "MODEL0003", architecture: "EfficientNet-B4", experiment_id: "EXP0007", threshold: 0.516 },
  { model_id: "MODEL0004", architecture: "ViT-B/16", experiment_id: "EXP0008", threshold: 0.491 },
];

export function LandingPage() {
  const { health, version, apiBaseUrl } = useSystem();
  const roster =
    Array.isArray(version?.available_models) && version.available_models.length > 0
      ? version.available_models
      : DEFAULT_ROSTER;
  const loadedCount = roster.filter((m) => m.artifact_present).length;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-gradient-to-br from-slate-900/95 via-slate-950/95 to-sky-950/30 p-8 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label="Module 14 — Evidence-Driven Forensic Investigation" tone="info" size="md" />
            <StatusBadge
              label={
                loadedCount > 0
                  ? `${loadedCount}/${roster.length} Trained Weights Ready`
                  : "K=3 Cross-Paradigm Governance"
              }
              tone={loadedCount > 0 ? "completed" : "info"}
              size="md"
            />
          </div>
          {version ? (
            <VersionBadge
              systemVersion={version.system_version}
              modelId={version.model_id}
              gitCommit={version.git_commit}
              datasetId={version.dataset_id}
              experimentId={version.experiment_id}
            />
          ) : null}
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-50 sm:text-4xl">
          AI Forensic Analyst — Evidence-Driven Investigation Platform
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300">
          An auditable 18-module synthetic face forensics platform where deep-learning detectors
          (ResNet-50, EfficientNet-B4, and ViT-B/16) act strictly as isolated specialist collectors—never
          sole decision makers. Every investigation runs independent signal collectors, validates per-item
          reliability, fuses cross-paradigm evidence, separates E4-calibrated four-dimensional confidence
          from raw softmax probability, computes Policy A.9 numeric Grad-CAM attribution, and produces a
          reproducible Template 24 case report.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link to="/investigate/upload">
            <Button variant="primary" size="lg">
              Start New Investigation
            </Button>
          </Link>
          <Link to="/investigate">
            <Button variant="secondary" size="lg">
              Investigation Dashboard
            </Button>
          </Link>
          <Link to="/system">
            <Button variant="outline" size="lg">
              System & Version Provenance
            </Button>
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Backend API Status"
          value={health?.status || "ready"}
          detail={`Configured API: ${apiBaseUrl}`}
        />
        <MetricCard
          label="Specialist Backbones (MOD004)"
          value={`K=${roster.length} Ensemble`}
          detail="ResNet-50 • EfficientNet-B4 • ViT-B/16"
        />
        <MetricCard
          label="Fusion & Confidence"
          value={version?.fusion_strategy_id || "rule_based"}
          detail={`Formula: ${version?.confidence_formula_id || "e4_calibrated_v1"}`}
        />
        <MetricCard
          label="Decision Vocabulary (MOD008)"
          value="4-Way"
          detail="Real • Fake • Inconclusive • Unknown"
        />
      </div>

      <Card
        title="Cross-Paradigm Specialist Roster (K=3 Governance)"
        subtitle="CNN + Vision Transformer specialists evaluated against frozen validation thresholds; cross-paradigm disagreement triggers governed Inconclusive abstention"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {roster.map((model) => (
            <div
              key={model.model_id}
              className="rounded-lg border border-slate-800 bg-slate-950/70 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-sky-400">{model.model_id}</span>
                <StatusBadge
                  label={
                    model.cached_in_memory
                      ? "Cached in RAM"
                      : model.artifact_present
                        ? "Weights Ready"
                        : "Registry Ready"
                  }
                  tone={model.artifact_present ? "completed" : "info"}
                />
              </div>
              <p className="mt-1.5 text-sm font-semibold text-slate-100">{model.architecture}</p>
              <p className="mt-1 font-mono text-[11px] text-slate-400">
                {model.experiment_id} • τ ={" "}
                {typeof model.threshold === "number" ? model.threshold.toFixed(3) : "—"}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <Card
        title="9-Stage Forensic Investigation Pipeline (MOD014)"
        subtitle="Every upload progresses through nine auditable stages rather than emitting a bare percentage verdict"
      >
        <ol className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {PROGRESS_STAGES.map((stage, idx) => (
            <li
              key={stage}
              className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5 text-xs text-slate-200"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-950 font-mono text-[11px] font-bold text-sky-300">
                {idx + 1}
              </span>
              <span>{stage}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
