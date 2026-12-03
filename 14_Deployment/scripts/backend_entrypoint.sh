#!/usr/bin/env bash
set -euo pipefail

# Ensure persistent runtime directories and immutable CSV registries exist with headers
mkdir -p "${FORENSIC_MEDIA_ROOT:-/app/runtime/cases}" \
         "${FORENSIC_LOG_DIR:-/app/runtime/logs}" \
         "$(dirname "${FORENSIC_EVIDENCE_REGISTRY:-/app/runtime/registries/evidence_registry.csv}")" \
         "$(dirname "${FORENSIC_CASE_REGISTRY:-/app/runtime/registries/case_registry.csv}")"

python3 - <<'PY'
import os, sys
from pathlib import Path
sys.path.insert(0, "/app/11_AI_Forensic_System")
from evidence.registry import HEADER as EV_HEADER
from audit import HEADER as CASE_HEADER

ev_path = Path(os.environ.get("FORENSIC_EVIDENCE_REGISTRY", "/app/runtime/registries/evidence_registry.csv"))
if not ev_path.is_file() or ev_path.stat().st_size == 0:
    ev_path.parent.mkdir(parents=True, exist_ok=True)
    ev_path.write_text(",".join(EV_HEADER) + "\n", encoding="utf-8")
    print(f"[entrypoint] Initialized empty evidence registry at {ev_path}")

case_path = Path(os.environ.get("FORENSIC_CASE_REGISTRY", "/app/runtime/registries/case_registry.csv"))
if not case_path.is_file() or case_path.stat().st_size == 0:
    case_path.parent.mkdir(parents=True, exist_ok=True)
    case_path.write_text(",".join(CASE_HEADER) + "\n", encoding="utf-8")
    print(f"[entrypoint] Initialized empty case registry at {case_path}")
PY

echo "[entrypoint] Starting Gunicorn for AI Forensic Analyst Backend..."
exec gunicorn forensic_backend.wsgi:application -c /app/14_Deployment/gunicorn/gunicorn.conf.py
