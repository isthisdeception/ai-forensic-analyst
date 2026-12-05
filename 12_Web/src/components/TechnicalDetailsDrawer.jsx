import React, { useState } from "react";

export function TechnicalDetailsDrawer({
  title = "Technical & Audit Details",
  subtitle = "Thesis provenance, module codes, and immutable identifiers",
  defaultOpen = false,
  testId = "technical-details-drawer",
  children,
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      data-testid={testId}
      className="rounded-xl border border-slate-800/90 bg-slate-900/50 transition-colors"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-800/40"
      >
        <div>
          <span className="text-xs font-semibold text-slate-200">{title}</span>
          {subtitle ? <p className="mt-0.5 text-[11px] text-slate-400">{subtitle}</p> : null}
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-950/70 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
          <span>{open ? "Hide" : "Show"}</span>
          <span aria-hidden="true">{open ? "▴" : "▾"}</span>
        </span>
      </button>
      {open ? (
        <div className="border-t border-slate-800/80 px-4 py-4 text-xs text-slate-300">
          {children}
        </div>
      ) : null}
    </div>
  );
}
