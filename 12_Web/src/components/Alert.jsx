import React, { useState } from "react";
import { humanizeFailure } from "../utils/humanize.js";

const ALERT_STYLES = {
  info: "border-sky-800 bg-sky-950/40 text-sky-200",
  warning: "border-amber-700 bg-amber-950/40 text-amber-200",
  error: "border-rose-700 bg-rose-950/40 text-rose-200",
  success: "border-emerald-700 bg-emerald-950/40 text-emerald-200",
};

export function Alert({ title, tone = "info", children, failureRecord = null }) {
  const [showTech, setShowTech] = useState(false);
  const role = tone === "error" || tone === "warning" ? "alert" : "status";
  const friendly = failureRecord ? humanizeFailure(failureRecord) : null;
  const displayTitle = title || friendly?.title;

  return (
    <div
      role={role}
      className={`rounded-md border p-3.5 text-xs ${ALERT_STYLES[tone] || ALERT_STYLES.info}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {displayTitle ? <p className="font-semibold">{displayTitle}</p> : null}
          {children ? (
            <div className={displayTitle ? "mt-1" : ""}>{children}</div>
          ) : friendly ? (
            <p className="mt-1 opacity-90">{friendly.message}</p>
          ) : null}
        </div>
        {failureRecord ? (
          <button
            type="button"
            onClick={() => setShowTech((prev) => !prev)}
            aria-expanded={showTech}
            className="rounded border border-current/30 px-2 py-0.5 text-[11px] font-medium opacity-80 hover:opacity-100"
          >
            {showTech ? "Hide Details ▴" : "Details ▾"}
          </button>
        ) : null}
      </div>
      {failureRecord && showTech ? (
        <dl className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-current/20 pt-2 font-mono text-[11px] opacity-90 sm:grid-cols-4">
          <div>
            <dt className="font-semibold">Notice ID</dt>
            <dd>{failureRecord.failure_id || "—"}</dd>
          </div>
          <div>
            <dt className="font-semibold">Code</dt>
            <dd>{failureRecord.name}</dd>
          </div>
          <div>
            <dt className="font-semibold">Stage / Module</dt>
            <dd>
              {friendly?.stageLabel} ({failureRecord.module_id})
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Raw Detail</dt>
            <dd className="break-words">{failureRecord.detail}</dd>
          </div>
        </dl>
      ) : null}
    </div>
  );
}
