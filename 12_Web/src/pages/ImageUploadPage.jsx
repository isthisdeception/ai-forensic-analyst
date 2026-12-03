import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { createCase, uploadCaseImage } from "../api/index.js";
import {
  Alert,
  Button,
  Card,
  ErrorState,
  ImageViewer,
  StatusBadge,
  UploadArea,
} from "../components/index.js";
import { useSystem } from "../context/SystemContext.jsx";
import { recordSessionCaseId } from "./InvestigationDashboardPage.jsx";

const SINGLE_MODEL_OPTIONS = [
  { id: "MODEL0001", label: "MODEL0001 — ResNet-50 (EXP0001 Baseline CNN)" },
  { id: "MODEL0003", label: "MODEL0003 — EfficientNet-B4 (EXP0007 Compound CNN)" },
  { id: "MODEL0004", label: "MODEL0004 — ViT-B/16 (EXP0008 Vision Transformer)" },
];

export function ImageUploadPage() {
  const { caseId: routeCaseId } = useParams();
  const navigate = useNavigate();
  const { version } = useSystem();
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [analysisMode, setAnalysisMode] = useState(version?.default_analysis_mode || "k1");
  const [selectedModelId, setSelectedModelId] = useState(version?.model_id || "MODEL0001");
  const [modeTouched, setModeTouched] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!modeTouched && version?.default_analysis_mode) {
      setAnalysisMode(version.default_analysis_mode);
    }
  }, [version?.default_analysis_mode, modeTouched]);

  const availableModels = version?.available_models || [];
  const k3Models = version?.default_specialist_models || ["MODEL0001", "MODEL0003", "MODEL0004"];

  const handleFileSelect = (file) => {
    setSelectedFile(file);
    setError(null);
    if (file && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl("");
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;
    setUploading(true);
    setError(null);
    try {
      let targetCaseId = routeCaseId;
      if (!targetCaseId) {
        const createArgs =
          analysisMode === "k3"
            ? { analysisMode: "k3", specialistModels: k3Models }
            : { analysisMode: "k1", modelId: selectedModelId };
        const allocated = await createCase(createArgs);
        targetCaseId = allocated.case_id;
      }
      recordSessionCaseId(targetCaseId);
      await uploadCaseImage(targetCaseId, selectedFile);
      navigate(`/cases/${targetCaseId}/progress`);
    } catch (err) {
      setError(err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card
        title={
          routeCaseId
            ? `Upload Image for Case ${routeCaseId} (MOD001)`
            : "Start Forensic Investigation — Image Upload (MOD001)"
        }
        subtitle="Files are validated by MOD001 (format, byte size) and MOD002 (decode, resolution, channels, noise, single-face gate). Rejected files are never stored."
      >
        <form onSubmit={handleUploadSubmit} className="space-y-5">
          {!routeCaseId ? (
            <fieldset className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-sky-400">
                Forensic Specialist Mode (MOD004 / MOD007)
              </legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="mode-k3-btn"
                  aria-pressed={analysisMode === "k3"}
                  onClick={() => {
                    setModeTouched(true);
                    setAnalysisMode("k3");
                  }}
                  className={`rounded-lg border p-3 text-left transition-all ${
                    analysisMode === "k3"
                      ? "border-sky-500 bg-sky-950/40 ring-1 ring-sky-500/40"
                      : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">
                      K=3 Multi-Specialist Fusion
                    </span>
                    <StatusBadge label="Recommended" tone="completed" />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Runs ResNet-50 + EfficientNet-B4 + ViT-B/16 with cross-paradigm disagreement
                    abstention and consensus Grad-CAM.
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="mode-k1-btn"
                  aria-pressed={analysisMode === "k1"}
                  onClick={() => {
                    setModeTouched(true);
                    setAnalysisMode("k1");
                  }}
                  className={`rounded-lg border p-3 text-left transition-all ${
                    analysisMode === "k1"
                      ? "border-sky-500 bg-sky-950/40 ring-1 ring-sky-500/40"
                      : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">
                      K=1 Single-Specialist Baseline
                    </span>
                    <StatusBadge label="Fast CPU" tone="info" />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Runs one selected detector specialist with full 9-collector forensic evidence &
                    E4 calibration.
                  </p>
                </button>
              </div>

              {analysisMode === "k1" ? (
                <div className="pt-1">
                  <label
                    htmlFor="specialist-model-select"
                    className="block text-[11px] font-medium text-slate-300"
                  >
                    Select Single Specialist Model
                  </label>
                  <select
                    id="specialist-model-select"
                    value={selectedModelId}
                    onChange={(e) => setSelectedModelId(e.target.value)}
                    disabled={uploading}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                  >
                    {SINGLE_MODEL_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {availableModels.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
                  <span>Server Weights:</span>
                  {availableModels.map((m) => (
                    <span
                      key={m.model_id}
                      className={`rounded border px-2 py-0.5 font-mono ${
                        m.artifact_present
                          ? "border-emerald-800 bg-emerald-950/50 text-emerald-300"
                          : "border-slate-700 bg-slate-900 text-slate-400"
                      }`}
                    >
                      {m.model_id} ({m.architecture}): {m.artifact_present ? "ready" : "not mounted"}
                    </span>
                  ))}
                </div>
              ) : null}
            </fieldset>
          ) : null}

          <UploadArea
            onFileSelect={handleFileSelect}
            disabled={uploading}
            selectedFile={selectedFile}
            error={error}
          />
          {selectedFile ? (
            <ImageViewer
              fileUrl={previewUrl}
              filename={selectedFile.name}
              byteSize={selectedFile.size}
            />
          ) : null}
          <Alert title="Forensic Intake Policy (MOD001 & §8.6)" tone="info">
            Each accepted upload receives an immutable versioned identifier (
            <code>CASExxxxxx-input-01</code>, <code>-02</code>, …) and is never overwritten.
          </Alert>
          <div className="flex items-center justify-end gap-3">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={!selectedFile}
              loading={uploading}
            >
              Submit for Forensic Investigation
            </Button>
          </div>
        </form>
      </Card>

      {error ? (
        <ErrorState
          error={error}
          title="Intake or Upload Rejected (MOD016)"
          onRetry={() => setError(null)}
        />
      ) : null}
    </div>
  );
}
