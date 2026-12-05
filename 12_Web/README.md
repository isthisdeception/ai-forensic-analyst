# 12_Web

React 18 + Vite + Tailwind CSS web frontend for the **AI Forensic Analyst** platform.

## Highlights

- **14 pages & 24 reusable components** covering case upload, staged investigation progress, human-readable verdict summaries, interactive evidence inspection, consensus Grad-CAM heatmaps, printable/downloadable case reports, and system/API status views.
- **Plain-language UX with Audit Provenance:** Presents findings clearly for non-technical users while preserving full model IDs, calibration metrics, and `EV` traceability inside collapsible `Technical & Audit Details` drawers.
- **Centralized API Client (`src/api/`):** Typed interface over all 10 `/api/v1/` backend endpoints with normalized error handling (`VITE_API_BASE_URL`).

## Local Development

```bash
cd 12_Web
cp .env.example .env
npm ci
npm run dev
```

## Tests & Production Build

```bash
cd 12_Web
npm test
npm run build
```

See [`architecture.md`](./architecture.md) and [`api_client_spec.md`](./api_client_spec.md) for frontend structure and API client contracts.
