import React from "react";
import { Link, useParams } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  ErrorState,
  LoadingSpinner,
  ProgressIndicator,
  Timeline,
} from "../components/index.js";
import { useInvestigation } from "../hooks/useInvestigation.js";
import { InvestigationLayout } from "../layouts/InvestigationLayout.jsx";

export function InvestigationProgressPage() {
  const { caseId } = useParams();
  const { caseDetail, jobStatus, decision, loading, error, refresh } = useInvestigation(caseId);

  const stage = jobStatus?.stage || caseDetail?.stage || "Created";
  const status = jobStatus?.status || caseDetail?.status || "created";
  const stageHistory = jobStatus?.stage_history || [];
  const progressPercent = jobStatus?.progress_percent ?? (status === "completed" ? 100 : 0);
  const failures = jobStatus?.failures || [];

  return (
    <InvestigationLayout
      caseId={caseId}
      caseDetail={{ ...caseDetail, case_id: caseId, stage }}
      decisionRecord={decision}
      activeTab="progress"
    >
      <ProgressIndicator
        stage={stage}
        stageHistory={stageHistory}
        status={status}
        progressPercent={progressPercent}
      />

      {status === "completed" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-800/70 bg-emerald-950/30 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-emerald-200">
              Forensic Investigation Complete — All 9 Stages Recorded
            </p>
            <p className="text-xs text-emerald-300/80">
              {failures.length > 0
                ? `Completed with ${failures.length} non-fatal MOD016 notice(s). Open Result Summary to inspect evidence, decision, and limitations.`
                : "Decision, calibrated 4D confidence, Grad-CAM attribution, and Template 24 report are ready."}
            </p>
          </div>
          <Link to={`/cases/${caseId}/result`}>
            <Button variant="primary" size="sm">
              View Result Summary →
            </Button>
          </Link>
        </div>
      ) : null}

      {loading && !jobStatus ? <LoadingSpinner label="Polling investigation status…" /> : null}
      {error ? <ErrorState error={error} onRetry={refresh} /> : null}

      {failures.map((fail) =>
        status === "completed" ? (
          <Alert
            key={fail.failure_id || fail.name}
            title={
              fail.name === "model_unavailable"
                ? "Specialist Model Weight Not Mounted (Non-Fatal MOD016 Notice)"
                : "Pipeline Warning (MOD016)"
            }
            tone="warning"
            failureRecord={fail}
          />
        ) : (
          <ErrorState
            key={fail.failure_id || fail.name}
            error={fail}
            title={
              fail.name === "low_confidence"
                ? "Pipeline Warning (MOD016)"
                : "Investigation Stopped by Validation / Pipeline Gate (MOD016)"
            }
          />
        )
      )}

      <Card
        title="Executed Pipeline Trace"
        subtitle="Real-time stage progression reported by GET /cases/{id}/status"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={refresh}>
              Refresh Status
            </Button>
            {status === "completed" ? (
              <Link to={`/cases/${caseId}/result`}>
                <Button variant="outline" size="sm">
                  Open Decision & Confidence →
                </Button>
              </Link>
            ) : null}
          </div>
        }
      >
        <Timeline
          steps={stageHistory}
          currentStep={stage}
          failedStep={status === "failed" ? stage : ""}
        />
      </Card>
    </InvestigationLayout>
  );
}
