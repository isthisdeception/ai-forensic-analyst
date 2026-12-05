import React, { useEffect, useMemo, useRef, useState } from "react";
import { humanizeModelName } from "../utils/humanize.js";
import { StatusBadge } from "./StatusBadge.jsx";

const COLORMAPS = {
  inferno: (v) => {
    const t = Math.max(0, Math.min(1, v));
    if (t < 0.25) return [Math.round(t * 4 * 87), Math.round(t * 4 * 16), Math.round(20 + t * 4 * 90)];
    if (t < 0.5) {
      const k = (t - 0.25) * 4;
      return [Math.round(87 + k * 101), Math.round(16 + k * 39), Math.round(110 - k * 26)];
    }
    if (t < 0.75) {
      const k = (t - 0.5) * 4;
      return [Math.round(188 + k * 61), Math.round(55 + k * 87), Math.round(84 - k * 75)];
    }
    const k = (t - 0.75) * 4;
    return [Math.round(249 + k * 3), Math.round(142 + k * 113), Math.round(9 + k * 155)];
  },
  thermal: (v) => {
    const t = Math.max(0, Math.min(1, v));
    const r = Math.round(Math.min(255, Math.max(0, 255 * (1.5 * t - 0.2))));
    const g = Math.round(Math.min(255, Math.max(0, 255 * Math.sin(Math.PI * t))));
    const b = Math.round(Math.min(255, Math.max(0, 255 * (1 - 1.4 * t))));
    return [r, g, b];
  },
  cyanRed: (v) => {
    const t = Math.max(0, Math.min(1, v));
    const r = Math.round(t * 244);
    const g = Math.round((1 - Math.abs(t - 0.45) * 1.6) * 200);
    const b = Math.round((1 - t) * 235);
    return [r, Math.max(20, g), b];
  },
};

function interpolateGrid(values, u, v) {
  const rows = values.length;
  const cols = values[0]?.length || 0;
  if (!rows || !cols) return 0;
  const gy = Math.max(0, Math.min(rows - 1, v * (rows - 1)));
  const gx = Math.max(0, Math.min(cols - 1, u * (cols - 1)));
  const y0 = Math.floor(gy);
  const x0 = Math.floor(gx);
  const y1 = Math.min(rows - 1, y0 + 1);
  const x1 = Math.min(cols - 1, x0 + 1);
  const wy = gy - y0;
  const wx = gx - x0;
  const top = values[y0][x0] * (1 - wx) + values[y0][x1] * wx;
  const bot = values[y1][x0] * (1 - wx) + values[y1][x1] * wx;
  return top * (1 - wy) + bot * wy;
}

export function GradCamCanvas({ mapData, imageUrl, caseId }) {
  const canvasRef = useRef(null);
  const [opacity, setOpacity] = useState(0.58);
  const [colormap, setColormap] = useState("inferno");
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [selectedView, setSelectedView] = useState("consensus");

  const specialistKeys = useMemo(() => {
    if (mapData?.specialists && typeof mapData.specialists === "object") {
      return Object.keys(mapData.specialists);
    }
    return [];
  }, [mapData]);

  const activeMap = useMemo(() => {
    if (!mapData) return null;
    if (selectedView !== "consensus" && mapData.specialists?.[selectedView]) {
      return mapData.specialists[selectedView];
    }
    return mapData;
  }, [mapData, selectedView]);

  const values = activeMap?.values;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !Array.isArray(values) || values.length === 0) return;
    let ctx = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const imgData = ctx.createImageData(width, height);
    const mapper = COLORMAPS[colormap] || COLORMAPS.inferno;

    for (let y = 0; y < height; y += 1) {
      const v = y / Math.max(1, height - 1);
      for (let x = 0; x < width; x += 1) {
        const u = x / Math.max(1, width - 1);
        const val = interpolateGrid(values, u, v);
        const [r, g, b] = mapper(val);
        const idx = (y * width + x) * 4;
        imgData.data[idx] = r;
        imgData.data[idx + 1] = g;
        imgData.data[idx + 2] = b;
        imgData.data[idx + 3] = Math.round(Math.max(0.08, Math.min(1, val * 1.15)) * 255);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }, [values, colormap]);

  if (!activeMap || !Array.isArray(values) || values.length === 0) {
    return null;
  }

  const hotspot = activeMap.hotspot || {};

  return (
    <div
      data-testid="gradcam-canvas-panel"
      className="rounded-xl border border-slate-800 bg-slate-950/80 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Visual Attention Heatmap (Grad-CAM)
          </h3>
          <p className="text-xs text-slate-400">
            Brighter, warmer regions highlight which areas of the face most influenced the AI detector.
          </p>
        </div>
        <StatusBadge
          label={
            activeMap.architecture_family === "vit"
              ? "Transformer Attention"
              : "CNN Attention Map"
          }
          tone="info"
        />
      </div>

      {specialistKeys.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Grad-CAM specialist selector">
          <button
            type="button"
            onClick={() => setSelectedView("consensus")}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
              selectedView === "consensus"
                ? "border-sky-500 bg-sky-950/80 text-sky-200"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
            }`}
          >
            Combined ({specialistKeys.length} Models)
          </button>
          {specialistKeys.map((mid) => {
            const spec = mapData.specialists[mid];
            return (
              <button
                key={mid}
                type="button"
                onClick={() => setSelectedView(mid)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  selectedView === mid
                    ? "border-sky-500 bg-sky-950/80 text-sky-200"
                    : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
                }`}
              >
                {humanizeModelName(mid, spec?.architecture)}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[260px_1fr]">
        <div className="relative aspect-square w-full max-w-[260px] overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-inner">
          {imageUrl && !imageError ? (
            <img
              src={imageUrl}
              alt={`Uploaded forensic input for ${caseId || "case"}`}
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-900 text-[11px] text-slate-500">
              {imageLoaded ? "" : "Heatmap-only preview"}
            </div>
          )}
          <canvas
            ref={canvasRef}
            width={168}
            height={168}
            aria-label="Grad-CAM spatial attribution heatmap overlay"
            style={{ opacity }}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
        </div>

        <div className="flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="gradcam-opacity" className="font-medium text-slate-300">
                  Heatmap Overlay Opacity
                </label>
                <span className="font-mono text-sky-300">{Math.round(opacity * 100)}%</span>
              </div>
              <input
                id="gradcam-opacity"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="mt-1.5 w-full accent-sky-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400">Colormap:</span>
              {Object.keys(COLORMAPS).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setColormap(name)}
                  className={`rounded border px-2 py-0.5 text-[11px] capitalize ${
                    colormap === name
                      ? "border-sky-500 bg-sky-950 text-sky-200"
                      : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-[11px] text-slate-400">Peak Focus Region</dt>
              <dd className="font-mono text-slate-100">
                Row {hotspot.row ?? "—"}, Col {hotspot.col ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-400">Average Focus</dt>
              <dd className="font-mono text-slate-100">
                {typeof activeMap.mean === "number" ? `${Math.round(activeMap.mean * 100)}%` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-400">Resolution Grid</dt>
              <dd className="font-mono text-slate-200" title={activeMap.layer || "consensus"}>
                {activeMap.grid_rows || values.length}×{activeMap.grid_cols || values[0]?.length}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
