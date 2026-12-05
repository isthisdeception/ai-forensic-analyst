import React from "react";
import { Link, useParams } from "react-router-dom";
import { getCaseImageUrl } from "../api/index.js";
import {
  Card,
  EmptyState,
  ErrorState,
  GradCamCanvas,
  LoadingSpinner,
  StatusBadge,
  Table,
  TechnicalDetailsDrawer,
} from "../components/index.js";
import { useSystem } from "../context/SystemContext.jsx";
import { useInvestigation } from "../hooks/useInvestigation.js";
import { InvestigationLayout } from "../layouts/InvestigationLayout.jsx";

export function ExplanationViewerPage() {
  const { caseId } = useParams();
  const { apiBaseUrl } = useSystem();
  const { caseDetail, decision, explanation, loading, error, refresh } =
    useInvestigation(caseId);

  if (loading && !explanation && !error) {
    return (
      <InvestigationLayout caseId={caseId} caseDetail={caseDetail} activeTab="explanation">
        <LoadingSpinner label="Loading visual heatmap and reasoning summary…" />
      </InvestigationLayout>
    );
  }

  if (error) {
    return (
      <InvestigationLayout caseId={caseId} caseDetail={caseDetail} activeTab="explanation">
        <ErrorState error={error} onRetry={refresh} />
      </InvestigationLayout>
    );
  }

  const methods = explanation?.methods || [];
  const reasoning = explanation?.reasoning || null;
  const sentences = reasoning?.sentences || [];
  const gradCamEntry = methods.find(
    (m) => m.method === "grad_cam" && m.status === "recorded" && m.data?.values
  );
  const imageUrl = getCaseImageUrl(caseId, apiBaseUrl);

  return (
    <InvestigationLayout
      caseId={caseId}
      caseDetail={caseDetail}
      decisionRecord={decision}
      activeTab="explanation"
    >
      {gradCamEntry ? (
        <GradCamCanvas mapData={gradCamEntry.data} imageUrl={imageUrl} caseId={caseId} />
      ) : (
        <Card
          title="Visual Attention Heatmap (Grad-CAM)"
          subtitle="Shows which facial regions influenced the AI detector"
        >
          <EmptyState
            title="No visual heatmap was generated for this case"
            description="A Grad-CAM heatmap is created automatically whenever a trained AI model scores the uploaded portrait."
          />
        </Card>
      )}

      <Card
        title={`Step-by-Step Reasoning (${sentences.length} Verified ${sentences.length === 1 ? "Finding" : "Findings"})`}
        subtitle="Every statement below is verified directly against recorded forensic checks"
      >
        {sentences.length === 0 ? (
          <EmptyState
            title="No reasoning findings recorded"
            description="No verified check findings were available to build a written explanation."
          />
        ) : (
          <ol className="space-y-2.5">
            {sentences.map((sent, idx) => (
              <li
                key={idx}
                className="rounded-md border border-slate-800 bg-slate-950/60 p-3 text-xs"
              >
                <p className="text-slate-100">{sent.text}</p>
                {Array.isArray(sent.evidence_ids) && sent.evidence_ids.length > 0 ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Link
                      to={`/cases/${caseId}/evidence`}
                      className="text-[11px] font-medium text-sky-400 hover:underline"
                    >
                      Inspect linked check ({sent.evidence_ids.length}) →
                    </Link>
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </Card>

      <TechnicalDetailsDrawer
        title="Technical Explainability & Policy A.9 Data (MOD010 / MOD011)"
        subtitle="Raw numeric attribution matrices, data-only policy stamp, and cited EV IDs"
        testId="explanation-technical-details"
      >
        <div className="space-y-4">
          <p className="text-[11px] text-slate-400">
            Figure Policy:{" "}
            <code className="font-mono text-slate-200">
              {explanation?.figure_policy || "A.9_data_only_no_rendered_images"}
            </code>{" "}
            — Backend emits numeric JSON matrices only; the browser renders the interactive overlay
            client-side.
          </p>

          {methods.length > 0 ? (
            <Table
              caption="Explainability methods"
              columns={[
                { key: "method", header: "Method" },
                {
                  key: "status",
                  header: "Status",
                  render: (row) => (
                    <StatusBadge
                      label={row.status}
                      tone={row.status === "recorded" ? "completed" : "Unknown"}
                    />
                  ),
                },
                {
                  key: "evidence_id",
                  header: "Validated EV ID",
                  render: (row) =>
                    row.evidence_id ? (
                      <Link
                        to={`/cases/${caseId}/evidence`}
                        className="font-mono text-sky-300 hover:underline"
                      >
                        {row.evidence_id}
                      </Link>
                    ) : (
                      <span className="font-mono text-slate-500">null</span>
                    ),
                },
                {
                  key: "data",
                  header: "Numeric Map Data (A.9 Data-Only)",
                  render: (row) =>
                    row.data ? (
                      <pre className="max-h-32 max-w-md overflow-auto rounded bg-slate-950 p-2 font-mono text-[11px] text-slate-200">
                        {JSON.stringify(row.data)}
                      </pre>
                    ) : (
                      <span className="font-mono text-slate-500">null (no_data)</span>
                    ),
                },
              ]}
              rows={methods.map((m) => ({ ...m, id: m.method }))}
            />
          ) : null}
        </div>
      </TechnicalDetailsDrawer>
    </InvestigationLayout>
  );
}
