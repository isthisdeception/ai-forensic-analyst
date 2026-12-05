import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getCaseImageUrl } from "../api/index.js";
import {
  Alert,
  Button,
  Card,
  ConfidenceGauge,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  SpecialistBreakdown,
  StatusBadge,
  TechnicalDetailsDrawer,
  Timeline,
  VersionBadge,
} from "../components/index.js";
import { useSystem } from "../context/SystemContext.jsx";
import { useInvestigation } from "../hooks/useInvestigation.js";
import { InvestigationLayout } from "../layouts/InvestigationLayout.jsx";
import {
  humanizeDecision,
  humanizeLimitation,
  humanizeMode,
  humanizeRule,
} from "../utils/humanize.js";

const CONFIDENCE_META = [
  {
    key: "prediction_confidence",
    label: "1. Detector Accuracy",
    interpretation:
      "How accurate this AI model has been on validated test images for the same type of prediction.",
  },
  {
    key: "evidence_confidence",
    label: "2. Image & Signal Quality",
    interpretation:
      "Overall quality and consistency across all visual forensic checks run on your uploaded image.",
  },
  {
    key: "system_confidence",
    label: "3. Analysis Health",
    interpretation:
      "Whether every check and AI model completed cleanly without missing files, errors, or skipped steps.",
  },
  {
    key: "decision_confidence",
    label: "4. Overall Trust Score",
    interpretation:
      "Combined reliability of this verdict—automatically lowered when image signals are weak or detectors disagree.",
  },
];

export function ResultSummaryPage() {
  const { caseId } = useParams();
  const { apiBaseUrl } = useSystem();
  const [thumbFailed, setThumbFailed] = useState(false);
  const { caseDetail, jobStatus, evidence, decision, reportJson, loading, error, refresh } =
    useInvestigation(caseId);

  if (loading && !decision && !error) {
    return (
      <InvestigationLayout caseId={caseId} caseDetail={caseDetail} activeTab="result">
        <LoadingSpinner label="Loading analysis verdict and reliability profile…" />
      </InvestigationLayout>
    );
  }

  if (error) {
    return (
      <InvestigationLayout caseId={caseId} caseDetail={caseDetail} activeTab="result">
        <ErrorState error={error} onRetry={refresh} />
      </InvestigationLayout>
    );
  }

  const failures = jobStatus?.failures || [];
  if (!decision) {
    return (
      <InvestigationLayout caseId={caseId} caseDetail={caseDetail} activeTab="result">
        {failures.length > 0 ? (
          failures.map((f) => <ErrorState key={f.failure_id || f.name} error={f} />)
        ) : (
          <EmptyState
            title="No verdict available yet"
            description="The analysis may still be running, or the photo did not pass the initial face/quality check."
            action={
              <Link to={`/cases/${caseId}/progress`}>
                <Button variant="primary" size="sm">
                  Check Analysis Progress
                </Button>
              </Link>
            }
          />
        )}
      </InvestigationLayout>
    );
  }

  const meta = decision.decision_metadata || {};
  const conf = meta.confidence || reportJson?.confidence || {};
  const limitations = reportJson?.limitations || [];
  const recommendations = reportJson?.recommendations || [];
  const stamps = reportJson?.version_stamps;
  const reasoningPath = decision.reasoning_path || [];
  const reasoningSteps = meta.reasoning_steps || [];
  const imageUrl = getCaseImageUrl(caseId, apiBaseUrl);
  const decisionInfo = humanizeDecision(decision.decision);

  return (
    <InvestigationLayout
      caseId={caseId}
      caseDetail={caseDetail}
      decisionRecord={decision}
      activeTab="result"
    >
      <Card
        title="Authenticity Verdict"
        subtitle="Combined outcome from AI detection models, visual forensic checks, and calibrated reliability scoring"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {!thumbFailed ? (
              <img
                src={imageUrl}
                alt={`Uploaded preview for ${caseId}`}
                onError={() => setThumbFailed(true)}
                className="h-20 w-20 rounded-xl border border-slate-700 object-cover shadow"
              />
            ) : null}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge label={decisionInfo.badge} tone={decisionInfo.tone} size="md" />
                {caseDetail?.analysis_mode ? (
                  <StatusBadge
                    label={humanizeMode(caseDetail.analysis_mode)}
                    tone={caseDetail.analysis_mode === "k3" ? "completed" : "info"}
                  />
                ) : null}
              </div>
              <p className="mt-2 text-sm font-semibold text-slate-100">{decisionInfo.title}</p>
              <p className="mt-0.5 max-w-xl text-xs text-slate-400">
                {humanizeRule(meta.rule_id, meta.lean)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/cases/${caseId}/explanation`}>
              <Button variant="primary" size="sm">
                View Heatmap & Reasoning
              </Button>
            </Link>
            <Link to={`/cases/${caseId}/evidence`}>
              <Button variant="secondary" size="sm">
                Forensic Checks ({reasoningPath.length})
              </Button>
            </Link>
            <Link to={`/cases/${caseId}/report`}>
              <Button variant="outline" size="sm">
                Full Report
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      <SpecialistBreakdown evidenceItems={evidence?.items || []} caseId={caseId} />

      <Card
        title="How Reliable Is This Result?"
        subtitle="Four independent reliability measures—any score that cannot be safely estimated is left honestly blank"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {CONFIDENCE_META.map((item) => (
            <ConfidenceGauge
              key={item.key}
              fieldKey={item.key}
              label={item.label}
              value={conf[item.key] ?? null}
              interpretation={item.interpretation}
            />
          ))}
        </div>
      </Card>

      {failures
        .filter((f) => f.name === "low_confidence")
        .map((warn) => (
          <Alert
            key={warn.failure_id || warn.name}
            tone="warning"
            failureRecord={warn}
          />
        ))}

      <Card
        title="Important Notes & Recommendations"
        subtitle="Key caveats to keep in mind when interpreting this analysis"
      >
        {limitations.length > 0 ? (
          <ul className="list-disc space-y-1.5 pl-4 text-xs text-slate-300">
            {limitations.map((lim, idx) => (
              <li key={idx}>{humanizeLimitation(lim)}</li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-slate-400">No special limitations were flagged for this image.</p>
        )}
        {recommendations.length > 0 ? (
          <div className="mt-4 border-t border-slate-800 pt-3">
            <p className="text-xs font-semibold text-slate-200">Suggested Next Steps</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-sky-300">
              {recommendations.map((rec, idx) => (
                <li key={idx}>{humanizeLimitation(rec)}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>

      <TechnicalDetailsDrawer
        title="Technical & Audit Details (Thesis Provenance)"
        subtitle="Raw MOD008/MOD009 rule metadata, cited EV IDs, and version stamps for academic review"
        testId="result-technical-details"
      >
        <div className="space-y-4">
          {stamps ? (
            <VersionBadge
              systemVersion={stamps.system_version}
              modelId={stamps.model_id}
              gitCommit={stamps.git_commit}
              datasetId={stamps.dataset_id}
              experimentId={stamps.experiment_id}
            />
          ) : null}

          <dl className="grid grid-cols-1 gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3 font-mono text-[11px] sm:grid-cols-4">
            <div>
              <dt className="text-slate-400">Raw Decision (MOD008)</dt>
              <dd className="text-slate-100">{decision.decision}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Rule ID / Lean</dt>
              <dd className="text-slate-100">
                {meta.rule_id || "—"} ({meta.lean || "—"})
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Fused Evidence ID</dt>
              <dd className="text-sky-300">{decision.fused_evidence_id || "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Confidence Evidence ID</dt>
              <dd className="text-sky-300">{decision.confidence_evidence_id || "—"}</dd>
            </div>
          </dl>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Cited Evidence Registry IDs ({reasoningPath.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {reasoningPath.map((evId) => (
                <Link
                  key={evId}
                  to={`/cases/${caseId}/evidence`}
                  className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs text-sky-300 hover:border-sky-500"
                >
                  {evId}
                </Link>
              ))}
            </div>
          </div>

          {reasoningSteps.length > 0 ? (
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Decision Trace Steps
              </p>
              <Timeline steps={reasoningSteps} />
            </div>
          ) : null}
        </div>
      </TechnicalDetailsDrawer>
    </InvestigationLayout>
  );
}
