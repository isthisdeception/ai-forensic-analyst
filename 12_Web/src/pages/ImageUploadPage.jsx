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
import { getModelMeta } from "../utils/humanize.js";
import { recordSessionCaseId } from "./InvestigationDashboardPage.jsx";

const SINGLE_MODEL_OPTIONS = [
  { id: "MODEL0001", label: "ResNet-50 — CNN Visual Detector" },
  { id: "MODEL0003", label: "EfficientNet-B4 — Fine-Detail CNN" },
  { id: "MODEL0004", label: "ViT-B/16 — Vision Transformer" },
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

  const availableModels = Array.isArray(version?.available_models) ? version.available_models : [];
  const mountedModels = availableModels.filter((m) => m.artifact_present);
  const allMultiReady = mountedModels.length >= 2;
  const k3Models = version?.default_specialist_models || ["MODEL0001", "MODEL0003", "MODEL0004"];

  useEffect(() => {
    if (modeTouched || !version) return;
    if (availableModels.length > 0 && mountedModels.length === 1) {
      setAnalysisMode("k1");
      setSelectedModelId(mountedModels[0].model_id);
      return;
    }
    if (version.default_analysis_mode) {
      setAnalysisMode(version.default_analysis_mode);
    }
  }, [version, availableModels.length, mountedModels.length, modeTouched]);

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
        title={routeCaseId ? `Upload Image for Case ${routeCaseId}` : "Check Image Authenticity"}
        subtitle="Upload a clear single-face portrait (JPG, PNG, or WEBP). Images are checked for clarity and face visibility before running AI detection."
      >
        <form onSubmit={handleUploadSubmit} className="space-y-5">
          {!routeCaseId ? (
            <fieldset className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-sky-400">
                Choose Analysis Mode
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
                      Multi-Model Consensus (3 AI)
                    </span>
                    <StatusBadge
                      label={
                        availableModels.length === 0 || allMultiReady
                          ? "Recommended"
                          : `${mountedModels.length}/${availableModels.length} Ready`
                      }
                      tone={availableModels.length === 0 || allMultiReady ? "completed" : "info"}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Combines ResNet-50, EfficientNet-B4, and ViT-B/16 for cross-model verification
                    and a combined attention heatmap.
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
                      Fast Single-Model Check
                    </span>
                    <StatusBadge
                      label={mountedModels.length === 1 ? "Ready Now" : "Fast"}
                      tone={mountedModels.length === 1 ? "completed" : "info"}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Runs one selected AI detector with full visual forensic checks, reliability
                    scoring, and a Grad-CAM heatmap.
                  </p>
                </button>
              </div>

              {analysisMode === "k1" ? (
                <div className="pt-1">
                  <label
                    htmlFor="specialist-model-select"
                    className="block text-[11px] font-medium text-slate-300"
                  >
                    AI Detector Model
                  </label>
                  <select
                    id="specialist-model-select"
                    value={selectedModelId}
                    onChange={(e) => setSelectedModelId(e.target.value)}
                    disabled={uploading}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
                  >
                    {SINGLE_MODEL_OPTIONS.map((opt) => {
                      const live = availableModels.find((m) => m.model_id === opt.id);
                      const suffix = live
                        ? live.artifact_present
                          ? " (Ready)"
                          : " (Not loaded yet)"
                        : "";
                      return (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                          {suffix}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : null}

              {availableModels.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
                  <span>Active AI Models:</span>
                  {availableModels.map((m) => {
                    const meta = getModelMeta(m.model_id, m.architecture);
                    return (
                      <span
                        key={m.model_id}
                        className={`rounded-full border px-2.5 py-0.5 font-medium ${
                          m.artifact_present
                            ? "border-emerald-800 bg-emerald-950/50 text-emerald-300"
                            : "border-slate-700 bg-slate-900 text-slate-400"
                        }`}
                      >
                        {meta.name}: {m.artifact_present ? "Ready" : "Pending"}
                      </span>
                    );
                  })}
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
          <Alert title="Privacy & Audit Record" tone="info">
            Each accepted upload is saved under its own immutable analysis record so results and
            reports remain reproducible. Unsupported or invalid files are rejected automatically.
          </Alert>
          <div className="flex items-center justify-end gap-3">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={!selectedFile}
              loading={uploading}
            >
              Analyze Image
            </Button>
          </div>
        </form>
      </Card>

      {error ? <ErrorState error={error} onRetry={() => setError(null)} /> : null}
    </div>
  );
}
