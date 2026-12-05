import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getCaseReport } from "../api/index.js";
import {
  Button,
  Card,
  ErrorState,
  LoadingSpinner,
  ReportViewer,
} from "../components/index.js";
import { useTheme } from "../context/ThemeContext.jsx";
import { useInvestigation } from "../hooks/useInvestigation.js";
import { InvestigationLayout } from "../layouts/InvestigationLayout.jsx";

export function ReportViewerPage() {
  const { caseId } = useParams();
  const { showToast } = useTheme();
  const { caseDetail, decision } = useInvestigation(caseId);
  const [activeFormat, setActiveFormat] = useState("markdown");
  const [reportJson, setReportJson] = useState(null);
  const [reportMarkdown, setReportMarkdown] = useState("");
  const [reportHtml, setReportHtml] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      getCaseReport(caseId, "json"),
      getCaseReport(caseId, "markdown"),
      getCaseReport(caseId, "html"),
    ])
      .then(([j, md, h]) => {
        if (!active) return;
        setReportJson(j);
        setReportMarkdown(md);
        setReportHtml(h);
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
  }, [caseId]);

  const handleCopy = () => {
    const content =
      activeFormat === "json"
        ? JSON.stringify(reportJson, null, 2)
        : activeFormat === "markdown"
        ? reportMarkdown
        : reportHtml;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(content || "");
    }
    showToast(`Copied ${activeFormat.toUpperCase()} report to clipboard`, "info");
  };

  return (
    <InvestigationLayout
      caseId={caseId}
      caseDetail={caseDetail}
      decisionRecord={decision}
      activeTab="report"
    >
      <Card
        title="Full Analysis Report"
        subtitle="Complete reproducible record including verdict, AI model scores, reliability profile, findings, and version provenance"
        actions={
          <Button variant="secondary" size="sm" onClick={handleCopy}>
            Copy Report
          </Button>
        }
      >
        {loading ? <LoadingSpinner label="Loading report formats…" /> : null}
        {error ? <ErrorState error={error} /> : null}
        {!loading && !error ? (
          <ReportViewer
            caseId={caseId}
            reportJson={reportJson}
            reportMarkdown={reportMarkdown}
            reportHtml={reportHtml}
            activeFormat={activeFormat}
            onFormatChange={setActiveFormat}
          />
        ) : null}
      </Card>
    </InvestigationLayout>
  );
}
