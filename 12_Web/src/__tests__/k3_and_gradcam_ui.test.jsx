import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../App.jsx";
import { PROGRESS_STAGES } from "../api/index.js";
import { SystemProvider } from "../context/SystemContext.jsx";
import { ThemeProvider } from "../context/ThemeContext.jsx";

function renderApp(initialEntry = "/") {
  return render(
    <ThemeProvider>
      <SystemProvider autoFetch={false}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <App />
        </MemoryRouter>
      </SystemProvider>
    </ThemeProvider>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Web Production Upgrades: K=3 Toggle, Specialist Breakdown, Grad-CAM Canvas, and Case List", () => {
  it("submits K=3 analysis_mode when user selects K=3 Multi-Specialist toggle on Upload page", async () => {
    const createBodies = [];
    const mockFetch = vi.fn(async (url, opts) => {
      if (url.endsWith("/cases") && opts?.method === "POST") {
        createBodies.push(JSON.parse(opts.body));
        return {
          ok: true,
          status: 201,
          text: async () =>
            JSON.stringify({
              case_id: "CASE000010",
              status: "created",
              stage: "Created",
              model_id: "MODEL0001",
              analysis_mode: "k3",
              specialist_models: ["MODEL0001", "MODEL0003", "MODEL0004"],
            }),
        };
      }
      if (url.endsWith("/cases/CASE000010/upload")) {
        return {
          ok: true,
          status: 202,
          text: async () =>
            JSON.stringify({
              case_id: "CASE000010",
              input_id: "CASE000010-input-01",
              intake: { status: "accepted" },
              job_status: "running",
              stage: "Uploading",
            }),
        };
      }
      if (url.endsWith("/cases/CASE000010/status")) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              case_id: "CASE000010",
              status: "completed",
              stage: "Complete",
              stage_history: PROGRESS_STAGES,
              progress_percent: 100,
              failures: [],
            }),
        };
      }
      return { ok: true, status: 200, text: async () => "{}" };
    });

    vi.stubGlobal("fetch", mockFetch);
    renderApp("/investigate/upload");

    fireEvent.click(screen.getByTestId("mode-k3-btn"));
    const fileInput = document.querySelector('input[type="file"]');
    fireEvent.change(fileInput, {
      target: { files: [new File(["png"], "face.png", { type: "image/png" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: /Analyze Image/i }));

    await waitFor(() => {
      expect(createBodies.length).toBe(1);
    });
    expect(createBodies[0].analysis_mode).toBe("k3");
    expect(createBodies[0].specialist_models).toEqual(["MODEL0001", "MODEL0003", "MODEL0004"]);
  });

  it("renders SpecialistBreakdown on ResultSummaryPage and GradCamCanvas on ExplanationViewerPage", async () => {
    const grid = Array.from({ length: 14 }, () => Array.from({ length: 14 }, () => 0.42));
    const mockFetch = vi.fn(async (url) => {
      if (url.endsWith("/cases/CASE000011/status")) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              case_id: "CASE000011",
              status: "completed",
              stage: "Complete",
              stage_history: PROGRESS_STAGES,
              progress_percent: 100,
              failures: [],
            }),
        };
      }
      if (url.endsWith("/cases/CASE000011")) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              case_id: "CASE000011",
              status: "completed",
              stage: "Complete",
              decision: "Inconclusive",
              model_id: "MODEL0001",
              analysis_mode: "k3",
              specialist_models: ["MODEL0001", "MODEL0003", "MODEL0004"],
              evidence_ids: ["EV000011", "EV000012", "EV000013"],
            }),
        };
      }
      if (url.includes("/cases/CASE000011/evidence")) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              case_id: "CASE000011",
              count: 3,
              items: [
                {
                  evidence_id: "EV000011",
                  evidence_type: "deep_learning_prediction",
                  source_module: "MOD006",
                  quality: "high",
                  processed_output: { model_id: "MODEL0001", value: 0.91, threshold: 0.395 },
                  raw_output: { architecture: "ResNet-50" },
                },
                {
                  evidence_id: "EV000012",
                  evidence_type: "deep_learning_prediction",
                  source_module: "MOD006",
                  quality: "high",
                  processed_output: { model_id: "MODEL0003", value: 0.84, threshold: 0.516 },
                  raw_output: { architecture: "EfficientNet-B4" },
                },
                {
                  evidence_id: "EV000013",
                  evidence_type: "deep_learning_prediction",
                  source_module: "MOD006",
                  quality: "high",
                  processed_output: { model_id: "MODEL0004", value: 0.12, threshold: 0.491 },
                  raw_output: { architecture: "ViT-B/16" },
                },
              ],
            }),
        };
      }
      if (url.endsWith("/cases/CASE000011/decision")) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              case_id: "CASE000011",
              decision: "Inconclusive",
              fused_evidence_id: "EV000020",
              confidence_evidence_id: "EV000022",
              reasoning_path: ["EV000011", "EV000012", "EV000013"],
              decision_metadata: {
                rule_id: "contested_directional_evidence_inconclusive",
                lean: "contested",
                confidence: {
                  prediction_confidence: 0.41,
                  evidence_confidence: 0.72,
                  system_confidence: 1.0,
                  decision_confidence: 0.35,
                },
              },
            }),
        };
      }
      if (url.includes("/cases/CASE000011/explanation")) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              case_id: "CASE000011",
              figure_policy: "A.9_data_only_no_rendered_images",
              methods: [
                {
                  method: "grad_cam",
                  status: "recorded",
                  evidence_id: "EV000019",
                  data: {
                    mode: "multi_specialist_consensus",
                    grid_rows: 14,
                    grid_cols: 14,
                    mean: 0.42,
                    max: 0.96,
                    hotspot: { row: 6, col: 7, value: 0.96 },
                    values: grid,
                    specialists: {
                      MODEL0001: { architecture: "ResNet-50", layer: "layer4", values: grid },
                      MODEL0004: { architecture: "ViT-B/16", layer: "vit.norm", values: grid },
                    },
                  },
                },
              ],
              reasoning: { sentences: [] },
            }),
        };
      }
      return { ok: true, status: 200, text: async () => "{}" };
    });

    vi.stubGlobal("fetch", mockFetch);

    const r1 = renderApp("/cases/CASE000011/result");
    await waitFor(() => {
      expect(screen.getByTestId("specialist-card-MODEL0001")).toBeInTheDocument();
      expect(screen.getByTestId("specialist-card-MODEL0003")).toBeInTheDocument();
      expect(screen.getByTestId("specialist-card-MODEL0004")).toBeInTheDocument();
    });
    expect(screen.getByText("Models Disagreed")).toBeInTheDocument();
    r1.unmount();

    const r2 = renderApp("/cases/CASE000011/explanation");
    await waitFor(() => {
      expect(screen.getByTestId("gradcam-canvas-panel")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Combined \(2 Models\)/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /ViT-B\/16/i })).toBeInTheDocument();
    r2.unmount();
  });

  it("loads persisted cases from GET /cases on InvestigationDashboardPage", async () => {
    const mockFetch = vi.fn(async (url) => {
      if (url.includes("/cases?limit=")) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              count: 1,
              cases: [
                {
                  case_id: "CASE000099",
                  status: "completed",
                  decision: "Real",
                  model_id: "MODEL0001",
                  analysis_mode: "k3",
                  specialist_models: ["MODEL0001", "MODEL0003", "MODEL0004"],
                },
              ],
            }),
        };
      }
      return { ok: true, status: 200, text: async () => "{}" };
    });

    vi.stubGlobal("fetch", mockFetch);
    renderApp("/investigate");

    await waitFor(() => {
      expect(screen.getByText("CASE000099")).toBeInTheDocument();
    });
    expect(screen.getByText("Multi-Model (3 AI)")).toBeInTheDocument();
    expect(screen.getByText("ResNet-50, EfficientNet-B4, ViT-B/16")).toBeInTheDocument();
  });

  it("defaults to light theme and toggles smoothly between light and dark themes via Navbar", () => {
    window.localStorage.removeItem("forensic_theme");
    renderApp("/");
    expect(document.documentElement.dataset.theme).toBe("light");
    const toggleBtn = screen.getByTestId("theme-toggle-btn");
    expect(toggleBtn).toHaveTextContent("Dark");
    fireEvent.click(toggleBtn);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(toggleBtn).toHaveTextContent("Light");
    fireEvent.click(toggleBtn);
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
