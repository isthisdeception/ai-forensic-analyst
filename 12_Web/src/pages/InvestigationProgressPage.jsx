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
              Analysis Complete — All 9 Checks Finished
            </p>
            <p className="text-xs text-emerald-300/80">
              {failures.length > 0
                ? `Finished with ${failures.length} advisory notice${failures.length > 1 ? "s" : ""}. Open the Verdict & Summary page to review the full result.`
                : "Your verdict, reliability profile, visual attention heatmap, and full report are ready."}
            </p>
          </div>
          <Link to={`/cases/${caseId}/result`}>
            <Button variant="primary" size="sm">
              View Result Summary →
            </Button>
          </Link>
        </div>
      ) : null}

      {loading && !jobStatus ? <LoadingSpinner label="Checking analysis progress…" /> : null}
      {error ? <ErrorState error={error} onRetry={refresh} /> : null}

      {failures.map((fail) =>
        status === "completed" ? (
          <Alert
            key={fail.failure_id || fail.name}
            tone="warning"
            failureRecord={fail}
          />
        ) : (
          <ErrorState
            key={fail.failure_id || fail.name}
            error={fail}
          />
        )
      )}

      <Card
        title="Analysis Step History"
        subtitle="Live progress through all automated image verification and AI detection steps"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={refresh}>
              Refresh
            </Button>
            {status === "completed" ? (
              <Link to={`/cases/${caseId}/result`}>
                <Button variant="outline" size="sm">
                  Open Verdict & Summary →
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
