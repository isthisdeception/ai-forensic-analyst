import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createCase, getCaseDetail, listCases } from "../api/index.js";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  StatusBadge,
  Table,
} from "../components/index.js";

const SESSION_CASES_KEY = "forensic_session_case_ids";

export function recordSessionCaseId(caseId) {
  if (!caseId || typeof sessionStorage === "undefined") return;
  try {
    const raw = sessionStorage.getItem(SESSION_CASES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!list.includes(caseId)) {
      sessionStorage.setItem(SESSION_CASES_KEY, JSON.stringify([caseId, ...list]));
    }
  } catch {
    // ignore storage errors
  }
}

export function getSessionCaseIds() {
  if (typeof sessionStorage === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(SESSION_CASES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function InvestigationDashboardPage() {
  const navigate = useNavigate();
  const [cases, setCases] = useState([]);
  const [lookupId, setLookupId] = useState("");
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  const loadKnownCases = useCallback(async () => {
    setLoading(true);
    try {
      const merged = new Map();
      try {
        const listed = await listCases({ limit: 50 });
        for (const item of listed?.cases || []) {
          if (item?.case_id) merged.set(item.case_id, item);
        }
      } catch {
        // fallback to session-tracked cases if list endpoint unavailable
      }
      const ids = getSessionCaseIds().filter((id) => !merged.has(id));
      if (ids.length > 0) {
        const results = await Promise.all(
          ids.map((id) => getCaseDetail(id).catch(() => null))
        );
        for (const item of results) {
          if (item?.case_id) merged.set(item.case_id, item);
        }
      }
      const sorted = Array.from(merged.values()).sort((a, b) =>
        String(b.case_id).localeCompare(String(a.case_id))
      );
      setCases(sorted);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKnownCases();
  }, [loadKnownCases]);

  const handleCreateNewCase = async () => {
    setCreating(true);
    setError(null);
    try {
      const created = await createCase();
      recordSessionCaseId(created.case_id);
      navigate(`/cases/${created.case_id}/upload`);
    } catch (err) {
      setError(err);
    } finally {
      setCreating(false);
    }
  };

  const handleLookup = async (e) => {
    e.preventDefault();
    const cleaned = lookupId.trim().toUpperCase();
    if (!cleaned) return;
    setLoading(true);
    setError(null);
    try {
      const detail = await getCaseDetail(cleaned);
      recordSessionCaseId(detail.case_id);
      setCases((prev) => [detail, ...prev.filter((c) => c.case_id !== detail.case_id)]);
      setLookupId("");
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card
        title="Investigation Dashboard"
        subtitle="Persisted forensic case ledger (`MOD015`) — inspect live cases, allocate a new case, or query by Case ID"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={loadKnownCases} disabled={loading}>
              Refresh
            </Button>
            <Button variant="primary" loading={creating} onClick={handleCreateNewCase}>
              + Allocate New Case
            </Button>
          </div>
        }
      >
        <form onSubmit={handleLookup} className="flex flex-wrap items-center gap-2">
          <label htmlFor="case-lookup-input" className="sr-only">
            Lookup Case ID
          </label>
          <input
            id="case-lookup-input"
            type="text"
            placeholder="Lookup Case ID (e.g. CASE000001)"
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            className="rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100"
          />
          <Button type="submit" variant="secondary" size="sm">
            Lookup Case
          </Button>
          <Link to="/investigate/upload" className="ml-auto">
            <Button variant="outline" size="sm">
              Quick Upload Flow →
            </Button>
          </Link>
        </form>
      </Card>

      {error ? <ErrorState error={error} onRetry={() => setError(null)} /> : null}
      {loading ? <LoadingSpinner label="Querying backend case ledger…" /> : null}

      <Card title={`Forensic Cases (${cases.length})`}>
        {cases.length === 0 ? (
          <EmptyState
            title="No forensic cases loaded yet"
            description="Start a new investigation or enter an existing CASExxxxxx ID above to query GET /cases/{id}."
            action={
              <Link to="/investigate/upload">
                <Button variant="primary" size="sm">
                  Upload First Image
                </Button>
              </Link>
            }
          />
        ) : (
          <Table
            caption="Forensic cases"
            columns={[
              {
                key: "case_id",
                header: "Case ID",
                render: (row) => (
                  <Link
                    to={`/cases/${row.case_id}/result`}
                    className="font-mono font-semibold text-sky-400 hover:underline"
                  >
                    {row.case_id}
                  </Link>
                ),
              },
              {
                key: "analysis_mode",
                header: "Mode",
                render: (row) => (
                  <StatusBadge
                    label={(row.analysis_mode || "k1").toUpperCase()}
                    tone={row.analysis_mode === "k3" ? "completed" : "info"}
                  />
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusBadge label={row.status} tone={row.status} />,
              },
              {
                key: "decision",
                header: "Decision",
                render: (row) =>
                  row.decision ? (
                    <StatusBadge label={row.decision} tone={row.decision} />
                  ) : (
                    <span className="text-slate-500">—</span>
                  ),
              },
              {
                key: "model_id",
                header: "Specialists",
                render: (row) => (
                  <span className="font-mono text-[11px] text-slate-300">
                    {Array.isArray(row.specialist_models) && row.specialist_models.length > 1
                      ? row.specialist_models.join(", ")
                      : row.model_id || "—"}
                  </span>
                ),
              },
              {
                key: "actions",
                header: "Actions",
                render: (row) => (
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/cases/${row.case_id}/result`}
                      className="text-sky-400 hover:underline"
                    >
                      Result
                    </Link>
                    <Link
                      to={`/cases/${row.case_id}/explanation`}
                      className="text-slate-300 hover:underline"
                    >
                      Grad-CAM
                    </Link>
                    <Link
                      to={`/cases/${row.case_id}/report`}
                      className="text-slate-300 hover:underline"
                    >
                      Report
                    </Link>
                  </div>
                ),
              },
            ]}
            rows={cases.map((c) => ({ ...c, id: c.case_id }))}
          />
        )}
      </Card>
    </div>
  );
}
