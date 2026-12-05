import React from "react";
import {
  formatConfidencePercent,
  humanizeEvidenceType,
  humanizeQuality,
} from "../utils/humanize.js";
import { StatusBadge } from "./StatusBadge.jsx";

export function EvidenceCard({ item, onSelectDependency }) {
  if (!item) return null;
  const headingId = `ev-card-${item.evidence_id}`;
  const friendly = humanizeEvidenceType(item.evidence_type, item);
  const hasConfidence =
    item.confidence !== null &&
    item.confidence !== undefined &&
    item.confidence !== "" &&
    Number.isFinite(Number(item.confidence));
  const cleanDescription = (item.description || "")
    .replace(/\s*\|\s*validation:\s*no_reliability_concern/i, "")
    .trim();

  return (
    <article
      aria-labelledby={headingId}
      className="rounded-lg border border-slate-800 bg-slate-900/70 p-4 text-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div>
          <h3 id={headingId} className="text-sm font-bold text-slate-100">
            {friendly.title}
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-400">{friendly.summary}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <StatusBadge label={humanizeQuality(item.quality)} tone={item.quality} />
        </div>
      </div>

      <p className="mt-2.5 text-slate-200">{cleanDescription || friendly.summary}</p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2 text-[11px] text-slate-400">
        <span>
          Signal Confidence:{" "}
          <strong className="font-semibold text-slate-200">
            {hasConfidence ? formatConfidencePercent(item.confidence) : "N/A (non-scoring check)"}
          </strong>
        </span>
        {onSelectDependency && Array.isArray(item.dependencies) && item.dependencies.length > 0 ? (
          <span className="text-slate-400">
            Based on {item.dependencies.length} prior check{item.dependencies.length > 1 ? "s" : ""}
          </span>
        ) : null}
      </div>
    </article>
  );
}
