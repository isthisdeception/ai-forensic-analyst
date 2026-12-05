import React from "react";
import { Link } from "react-router-dom";
import { PROGRESS_STAGES } from "../api/index.js";
import {
  Button,
  Card,
  MetricCard,
  StatusBadge,
  TechnicalDetailsDrawer,
  VersionBadge,
} from "../components/index.js";
import { useSystem } from "../context/SystemContext.jsx";
import { getModelMeta } from "../utils/humanize.js";

const DEFAULT_ROSTER = [
  { model_id: "MODEL0001", architecture: "ResNet-50", experiment_id: "EXP0001", threshold: 0.395 },
  { model_id: "MODEL0003", architecture: "EfficientNet-B4", experiment_id: "EXP0007", threshold: 0.516 },
  { model_id: "MODEL0004", architecture: "ViT-B/16", experiment_id: "EXP0008", threshold: 0.491 },
];

export function LandingPage() {
  const { health, version } = useSystem();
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
            <StatusBadge label="AI Image Authenticity & Forensics" tone="info" size="md" />
            <StatusBadge
              label={
                loadedCount > 0
                  ? `${loadedCount} of ${roster.length} AI Models Active`
                  : "Multi-Model Detection Platform"
              }
              tone={loadedCount > 0 ? "completed" : "info"}
              size="md"
            />
          </div>
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-50 sm:text-4xl">
          AI Forensic Analyst — Check If a Portrait Photo Is Real or AI-Generated
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300">
          Upload any single-face portrait to run independent visual forensic checks alongside trained
          AI detectors (ResNet-50, EfficientNet-B4, and Vision Transformer ViT-B/16). Instead of
          showing a blind percentage, the platform checks image quality, explains how reliable the
          result is, highlights the face regions that influenced the AI via an interactive heatmap,
          and transparently marks uncertain images as Inconclusive.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link to="/investigate/upload">
            <Button variant="primary" size="lg">
              Check an Image
            </Button>
          </Link>
          <Link to="/investigate">
            <Button variant="secondary" size="lg">
              View Analysis History
            </Button>
          </Link>
          <Link to="/system">
            <Button variant="outline" size="lg">
              System & Model Status
            </Button>
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Service Status"
          value={health?.status === "ok" || !health ? "Online" : "Degraded"}
          detail="Ready to analyze uploaded photos"
        />
        <MetricCard
          label="AI Detection Models"
          value={`${loadedCount > 0 ? loadedCount : roster.length} / ${roster.length}`}
          detail="ResNet-50 • EfficientNet-B4 • ViT-B/16"
        />
        <MetricCard
          label="Verification Style"
          value="Evidence-Based"
          detail="Forensic checks + calibrated reliability"
        />
        <MetricCard
          label="Possible Verdicts"
          value="4 Clear Outcomes"
          detail="Real • AI-Generated • Inconclusive • Unable to Verify"
        />
      </div>

      <Card
        title="AI Detection Specialists"
        subtitle="Three complementary neural architectures inspect facial textures, fine details, and global lighting consistency"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {roster.map((model) => {
            const meta = getModelMeta(model.model_id, model.architecture);
            return (
              <div
                key={model.model_id}
                className="rounded-lg border border-slate-800 bg-slate-950/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-100">{meta.name}</span>
                  <StatusBadge
                    label={
                      model.cached_in_memory
                        ? "Active in Memory"
                        : model.artifact_present
                          ? "Ready"
                          : "Pending Weights"
                    }
                    tone={model.artifact_present ? "completed" : "info"}
                  />
                </div>
                <p className="mt-1 text-xs font-medium text-sky-400">{meta.role}</p>
                <p className="mt-2 text-xs text-slate-400">{meta.description}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <Card
        title="How Every Image Is Checked (9 Steps)"
        subtitle="Each photo goes through nine transparent checks from upload to final report"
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

      <TechnicalDetailsDrawer
        title="Technical & Research Provenance"
        subtitle="Model IDs, experiment identifiers, calibration thresholds, and Git version stamp"
      >
        <div className="space-y-3">
          {version ? (
            <VersionBadge
              systemVersion={version.system_version}
              modelId={version.model_id}
              gitCommit={version.git_commit}
              datasetId={version.dataset_id}
              experimentId={version.experiment_id}
            />
          ) : null}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {roster.map((m) => (
              <div
                key={m.model_id}
                className="rounded border border-slate-800 bg-slate-950/60 p-2.5 font-mono text-[11px] text-slate-300"
              >
                <div>
                  {m.model_id} — {m.architecture}
                </div>
                <div className="text-slate-400">
                  {m.experiment_id} • τ ={" "}
                  {typeof m.threshold === "number" ? m.threshold.toFixed(3) : "—"}
                </div>
              </div>
            ))}
          </div>
        </div>
      </TechnicalDetailsDrawer>
    </div>
  );
}
