import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getCaseEvidence } from "../api/index.js";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  EvidenceCard,
  LoadingSpinner,
  Modal,
  StatusBadge,
  Table,
  TechnicalDetailsDrawer,
} from "../components/index.js";
import { useInvestigation } from "../hooks/useInvestigation.js";
import { InvestigationLayout } from "../layouts/InvestigationLayout.jsx";
import { formatConfidence } from "../utils/formatters.js";
import { humanizeEvidenceType, humanizeQuality } from "../utils/humanize.js";

const QUALITY_FILTERS = [
  { key: "all", label: "All Checks" },
  { key: "high", label: "High" },
  { key: "medium", label: "Moderate" },
  { key: "low", label: "Low" },
  { key: "unusable", label: "Not Usable" },
];

export function EvidenceViewerPage() {
  const { caseId } = useParams();
  const { caseDetail, decision } = useInvestigation(caseId);
  const [validatedOnly, setValidatedOnly] = useState(true);
  const [qualityFilter, setQualityFilter] = useState("all");
  const [evidenceData, setEvidenceData] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getCaseEvidence(caseId, { validatedOnly })
      .then((res) => {
        if (active) setEvidenceData(res);
      })
      .catch((err) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [caseId, validatedOnly]);

  const items = evidenceData?.items || [];
  const filtered =
    qualityFilter === "all"
      ? items
      : items.filter((item) => item.quality === qualityFilter);

  const handleSelectDependency = (depId) => {
    const found = items.find((it) => it.evidence_id === depId);
    if (found) setSelectedItem(found);
  };

  return (
    <InvestigationLayout
      caseId={caseId}
      caseDetail={caseDetail}
      decisionRecord={decision}
      activeTab="evidence"
    >
      <Card
        title="Forensic Checks & Signals"
        subtitle="Each independent visual check and AI score is inspected for reliability before contributing to the final verdict"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={validatedOnly ? "primary" : "secondary"}
              size="sm"
              onClick={() => setValidatedOnly((prev) => !prev)}
            >
              {validatedOnly ? "Verified Checks Only" : "Showing All Raw Records"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Filter by reliability:</span>
          {QUALITY_FILTERS.map((q) => (
            <button
              key={q.key}
              type="button"
              data-testid={`quality-filter-${q.key}`}
              onClick={() => setQualityFilter(q.key)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                qualityFilter === q.key
                  ? "bg-sky-600 text-white"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
      </Card>

      {loading ? <LoadingSpinner label="Loading forensic check details…" /> : null}
      {error ? <ErrorState error={error} /> : null}

      {!loading && filtered.length === 0 ? (
        <EmptyState
          title="No matching forensic checks"
          description="Try selecting a different reliability filter above."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((item) => {
              const friendly = humanizeEvidenceType(item.evidence_type, item);
              return (
                <div key={item.evidence_id} className="space-y-2">
                  <EvidenceCard
                    item={item}
                    onSelectDependency={handleSelectDependency}
                  />
                  <div className="flex justify-end">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setSelectedItem(item)}
                    >
                      Inspect Raw Data ({friendly.title})
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <TechnicalDetailsDrawer
            title="Audit Registry Table (EV IDs & Module Trail)"
            subtitle="Complete MOD005/MOD006 evidence registry rows with exact numeric confidences"
            testId="evidence-technical-table"
          >
            <Table
              caption="Evidence Registry Rows"
              columns={[
                { key: "evidence_id", header: "Evidence ID" },
                { key: "evidence_type", header: "Evidence Type" },
                { key: "source_module", header: "Source Module" },
                {
                  key: "quality",
                  header: "Quality (MOD006)",
                  render: (row) => (
                    <StatusBadge label={humanizeQuality(row.quality)} tone={row.quality} />
                  ),
                },
                {
                  key: "confidence",
                  header: "Confidence",
                  render: (row) => (
                    <span className="font-mono">{formatConfidence(row.confidence)}</span>
                  ),
                },
                { key: "description", header: "Description" },
              ]}
              rows={filtered.map((it) => ({ ...it, id: it.evidence_id }))}
            />
          </TechnicalDetailsDrawer>
        </>
      )}

      <Modal
        isOpen={Boolean(selectedItem)}
        title={
          selectedItem
            ? `${humanizeEvidenceType(selectedItem.evidence_type, selectedItem).title} — ${selectedItem.evidence_id}`
            : "Raw Check Data"
        }
        onClose={() => setSelectedItem(null)}
      >
        {selectedItem ? (
          <pre className="overflow-x-auto rounded bg-slate-950 p-3 font-mono text-xs text-slate-200">
            {JSON.stringify(selectedItem, null, 2)}
          </pre>
        ) : null}
      </Modal>
    </InvestigationLayout>
  );
}
