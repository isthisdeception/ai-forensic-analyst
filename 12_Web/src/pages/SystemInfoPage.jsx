import React from "react";
import {
  Button,
  Card,
  ErrorState,
  LoadingSpinner,
  MetricCard,
  StatusBadge,
  Table,
  TechnicalDetailsDrawer,
  VersionBadge,
} from "../components/index.js";
import { useSystem } from "../context/SystemContext.jsx";
import { getModelMeta, humanizeMode } from "../utils/humanize.js";

export function SystemInfoPage() {
  const { apiBaseUrl, health, version, loading, error, refreshSystemMeta } = useSystem();
  const checks = health?.checks || {};

  const checkRows = Object.entries(checks).map(([key, passed]) => ({
    id: key,
    check: key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    rawKey: key,
    status: passed ? "ok" : "degraded",
  }));

  const availableModels = Array.isArray(version?.available_models) ? version.available_models : [];
  const mountedCount = availableModels.filter((m) => m.artifact_present).length;

  return (
    <div className="space-y-6">
      <Card
        title="System Information & Reproducibility Provenance"
        subtitle="Live server health, AI model readiness, and full thesis reproducibility metadata"
        actions={
          <Button variant="secondary" size="sm" onClick={refreshSystemMeta}>
            Refresh Status
          </Button>
        }
      >
        {version ? (
          <VersionBadge
            systemVersion={version.system_version}
            modelId={version.model_id}
            gitCommit={version.git_commit}
            datasetId={version.dataset_id}
            experimentId={version.experiment_id}
          />
        ) : null}
      </Card>

      {loading ? <LoadingSpinner label="Checking server health and model readiness…" /> : null}
      {error ? <ErrorState error={error} onRetry={refreshSystemMeta} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label="Service Health"
          value={health?.status === "ok" || !health ? "Online" : "Degraded"}
          detail={`API endpoint: ${apiBaseUrl}`}
        />
        <MetricCard
          label="AI Models Ready"
          value={availableModels.length > 0 ? `${mountedCount} / ${availableModels.length}` : "—"}
          detail={`Default mode: ${humanizeMode(version?.default_analysis_mode || "k1")}`}
        />
        <MetricCard
          label="Platform Version"
          value={`v${version?.system_version || "0.1.0"}`}
          detail={`Commit: ${(version?.git_commit || "—").slice(0, 7)}`}
        />
      </div>

      {availableModels.length > 0 ? (
        <Card
          title="AI Detection Models Status"
          subtitle="Live disk and memory readiness of each trained detector on the server"
        >
          <Table
            caption="Specialist models"
            columns={[
              {
                key: "architecture",
                header: "Model",
                render: (row) => {
                  const meta = getModelMeta(row.model_id, row.architecture);
                  return (
                    <div>
                      <div className="font-semibold text-slate-100">{meta.name}</div>
                      <div className="text-[11px] text-slate-400">{meta.role}</div>
                    </div>
                  );
                },
              },
              {
                key: "artifact_present",
                header: "Weights Status",
                render: (row) => (
                  <StatusBadge
                    label={row.artifact_present ? "Ready (Mounted)" : "Not Mounted"}
                    tone={row.artifact_present ? "completed" : "Unknown"}
                  />
                ),
              },
              {
                key: "cached_in_memory",
                header: "Memory Cache",
                render: (row) => (
                  <StatusBadge
                    label={row.cached_in_memory ? "Warm in RAM" : "Cold (Loads on First Use)"}
                    tone={row.cached_in_memory ? "completed" : "info"}
                  />
                ),
              },
              {
                key: "threshold",
                header: "Decision Cutoff",
                render: (row) => (
                  <span className="font-mono">
                    {typeof row.threshold === "number" ? `${(row.threshold * 100).toFixed(1)}%` : "—"}
                  </span>
                ),
              },
              {
                key: "model_id",
                header: "Audit ID / Exp",
                render: (row) => (
                  <span className="font-mono text-[11px] text-slate-400">
                    {row.model_id} • {row.experiment_id}
                  </span>
                ),
              },
            ]}
            rows={availableModels.map((m) => ({ ...m, id: m.model_id }))}
          />
        </Card>
      ) : null}

      <TechnicalDetailsDrawer
        title="Full Server Health & Thesis Reproducibility Provenance"
        subtitle="Raw health checks, dataset/experiment IDs, fusion/confidence formulas, and Git SHA"
        defaultOpen={true}
        testId="system-technical-provenance"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Backend Health Checks
            </h3>
            <Table
              caption="Backend health checks"
              columns={[
                { key: "check", header: "Check" },
                {
                  key: "status",
                  header: "Status",
                  render: (row) => <StatusBadge label={row.status} tone={row.status} />,
                },
              ]}
              rows={checkRows}
            />
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Model, Dataset & Pipeline Provenance
            </h3>
            <Table
              caption="Version provenance"
              columns={[
                { key: "field", header: "Provenance Field" },
                { key: "value", header: "Value" },
              ]}
              rows={[
                { id: "model_id", field: "Primary Model ID", value: version?.model_id || "MODEL0001" },
                {
                  id: "specialists",
                  field: "K=3 Specialist Ensemble",
                  value: (version?.default_specialist_models || ["MODEL0001", "MODEL0003", "MODEL0004"]).join(", "),
                },
                { id: "model_version", field: "Model Version", value: version?.model_version || "1.0" },
                { id: "dataset_id", field: "Dataset & Pipeline ID", value: version?.dataset_id || "DS0001/v1.0/PP0001" },
                { id: "experiment_id", field: "Experiment ID", value: version?.experiment_id || "EXP0001" },
                { id: "fusion_strategy_id", field: "Fusion Strategy (DEC0009)", value: version?.fusion_strategy_id || "rule_based" },
                { id: "confidence_formula_id", field: "Confidence Formula (DEC0010)", value: version?.confidence_formula_id || "e4_calibrated_v1" },
                { id: "git_commit", field: "Git Commit SHA", value: version?.git_commit || "—" },
              ]}
            />
          </div>
        </div>
      </TechnicalDetailsDrawer>
    </div>
  );
}
