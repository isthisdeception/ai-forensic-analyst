import React from "react";
import { Link } from "react-router-dom";

export function Footer({ versionInfo = null }) {
  return (
    <footer className="mt-12 border-t border-slate-800 bg-slate-950 py-6 text-xs text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4">
        <p>
          AI Forensic Analyst — Evidence-Based Image Authenticity Platform. AI detector scores are
          paired with forensic checks and reliability estimates—never presented as absolute certainty.
        </p>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
          {versionInfo?.system_version ? <span>v{versionInfo.system_version}</span> : null}
          <Link to="/system" className="text-sky-400 hover:underline">
            System & Audit Info
          </Link>
        </div>
      </div>
    </footer>
  );
}
