import React, { useState } from "react";
import { humanizeFailure } from "../utils/humanize.js";
import { Button } from "./Button.jsx";

export function ErrorState({ error, title = "", onRetry = null }) {
  const [showTech, setShowTech] = useState(false);
  if (!error) return null;
  const rec =
    typeof error === "object"
      ? error
      : { detail: String(error), name: "unexpected_error", module_id: "MOD014" };
  const friendly = humanizeFailure(rec);
  const heading = title || friendly.title;
  const rawDetail = rec.detail || rec.message || "";

  return (
    <div
      role="alert"
      className="rounded-lg border border-rose-800 bg-rose-950/30 p-5 text-xs text-rose-200"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-rose-300">{heading}</h3>
          <p className="mt-1 text-rose-100">{friendly.message}</p>
          {rawDetail && rawDetail !== friendly.message ? (
            <p className="mt-1 text-[11px] text-rose-200/80">{rawDetail}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setShowTech((prev) => !prev)}
          aria-expanded={showTech}
          className="rounded border border-rose-700/70 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:border-rose-400"
        >
          {showTech ? "Hide Technical Details ▴" : "Technical Details ▾"}
        </button>
      </div>

      {showTech ? (
        <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-rose-900/70 pt-3 font-mono text-[11px] text-rose-300 sm:grid-cols-4">
          <div>
            <dt className="font-semibold">Error Code</dt>
            <dd>{rec.name || "unexpected_error"}</dd>
          </div>
          <div>
            <dt className="font-semibold">Stage / Module</dt>
            <dd>
              {friendly.stageLabel} ({rec.module_id || "MOD014"})
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Failure ID</dt>
            <dd>{rec.failure_id || "—"}</dd>
          </div>
          <div>
            <dt className="font-semibold">Case ID</dt>
            <dd>{rec.case_id || "—"}</dd>
          </div>
        </dl>
      ) : null}

      {onRetry ? (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry Request
          </Button>
        </div>
      ) : null}
    </div>
  );
}
