import React, { useState } from "react";
import {
  humanizeDecision,
  humanizeMode,
  humanizeModelList,
  humanizeRule,
} from "../utils/humanize.js";
import { StatusBadge } from "./StatusBadge.jsx";

/**
 * CaseSummary header card (`12_Web/architecture.md` §5 #24).
 * Presents plain-English verdict summary up front with an expandable technical audit row for thesis traceability.
 */
export function CaseSummary({ caseDetail = null, decisionRecord = null }) {
  const [showTech, setShowTech] = useState(false);
  const caseId = decisionRecord?.case_id || caseDetail?.case_id || "—";
  const decisionWord = decisionRecord?.decision || caseDetail?.decision || "";
  const decisionInfo = humanizeDecision(decisionWord);
  const stage = caseDetail?.stage || (decisionWord ? "Complete" : "Created");
  const modelId = caseDetail?.model_id || "MODEL0001";
  const specialists = caseDetail?.specialist_models || [modelId];
  const modeLabel = humanizeMode(
    caseDetail?.analysis_mode || (specialists.length > 1 ? "k3" : "k1")
  );
  const strategyId = decisionRecord?.decision_metadata?.strategy_id || "rule_based";
  const ruleId = decisionRecord?.decision_metadata?.rule_id || "";
  const lean = decisionRecord?.decision_metadata?.lean || "";
  const reasoningPath = decisionRecord?.reasoning_path || caseDetail?.evidence_ids || [];

  return (
    <header className="rounded-lg border border-slate-800 bg-slate-900/90 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Image Authenticity Analysis
          </p>
          <h1 className="mt-0.5 text-xl font-bold text-slate-100">
            {decisionWord ? decisionInfo.title : `Case ${caseId}`}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {decisionWord ? humanizeRule(ruleId, lean) : "Running automated visual and AI checks on your uploaded photo."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={stage} tone={stage} size="md" />
          {decisionWord ? (
            <StatusBadge
              label={`Verdict: ${decisionInfo.badge}`}
              tone={decisionInfo.tone}
              size="md"
            />
          ) : (
            <StatusBadge label="Verdict: Pending" tone="Unknown" size="md" />
          )}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-slate-400">AI Detector(s)</dt>
          <dd className="font-semibold text-slate-200">{humanizeModelList(specialists, modelId)}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Analysis Mode</dt>
          <dd className="font-semibold text-slate-200">{modeLabel}</dd>
        </div>
        <div className="flex items-end justify-between gap-2">
          <div>
            <dt className="text-slate-400">Forensic Checks Used</dt>
            <dd className="font-semibold text-slate-200">
              {reasoningPath.length > 0 ? `${reasoningPath.length} verified signals` : "Pending"}
            </dd>
          </div>
          <button
            type="button"
            onClick={() => setShowTech((prev) => !prev)}
            aria-expanded={showTech}
            className="rounded border border-slate-700 bg-slate-950/70 px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-sky-500 hover:text-sky-300"
          >
            {showTech ? "Hide Audit IDs ▴" : "Audit IDs ▾"}
          </button>
        </div>
      </dl>

      {showTech ? (
        <dl className="mt-3 grid grid-cols-1 gap-3 rounded-md border border-slate-800 bg-slate-950/60 p-3 text-[11px] sm:grid-cols-4">
          <div>
            <dt className="text-slate-400">Case ID</dt>
            <dd className="font-mono text-slate-200">{caseId}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Model / Strategy</dt>
            <dd className="font-mono text-slate-200">
              {specialists.join(", ")} • {strategyId}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">Decision Rule (MOD008)</dt>
            <dd className="font-mono text-slate-200">{ruleId || "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Cited EV IDs ({reasoningPath.length})</dt>
            <dd className="font-mono text-sky-300 break-all">
              {reasoningPath.length > 0 ? reasoningPath.join(", ") : "none"}
            </dd>
          </div>
        </dl>
      ) : null}
    </header>
  );
}
