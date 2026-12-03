import React from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../context/ThemeContext.jsx";
import { StatusBadge } from "./StatusBadge.jsx";
import { VersionBadge } from "./VersionBadge.jsx";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/investigate", label: "Dashboard" },
  { to: "/investigate/upload", label: "New Investigation" },
  { to: "/system", label: "System Info" },
  { to: "/docs", label: "Docs" },
  { to: "/api-docs", label: "API Contract" },
  { to: "/about", label: "About" },
];

function ThemeToggleIcon({ theme }) {
  if (theme === "dark") {
    return (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    );
  }
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export function Navbar({ healthStatus = "ok", versionInfo = null, activePath = "/" }) {
  const { theme, toggleTheme } = useTheme();
  const nextLabel = theme === "dark" ? "Light" : "Dark";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link to="/" className="text-base font-bold tracking-tight text-sky-400">
            AI Forensic Analyst
          </Link>
          <StatusBadge label={`API: ${healthStatus}`} tone={healthStatus} />
        </div>
        <nav aria-label="Primary" className="flex flex-wrap items-center gap-1">
          {NAV_LINKS.map((item) => {
            const isActive = activePath === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={isActive ? "page" : undefined}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "border border-sky-800 bg-sky-950 text-sky-300"
                    : "text-slate-300 hover:bg-slate-900 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="theme-toggle-btn"
            onClick={toggleTheme}
            aria-label={`Switch to ${nextLabel.toLowerCase()} theme`}
            title={`Switch to ${nextLabel} mode`}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500 hover:text-sky-300"
          >
            <ThemeToggleIcon theme={theme} />
            <span>{nextLabel}</span>
          </button>
          {versionInfo ? (
            <VersionBadge
              systemVersion={versionInfo.system_version}
              modelId={versionInfo.model_id}
              gitCommit={versionInfo.git_commit}
              datasetId={versionInfo.dataset_id}
              experimentId={versionInfo.experiment_id}
            />
          ) : null}
        </div>
      </div>
    </header>
  );
}
