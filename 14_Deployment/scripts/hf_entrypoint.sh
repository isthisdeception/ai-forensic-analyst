#!/usr/bin/env bash
set -euo pipefail

# Auto-generate an ephemeral production secret key if not configured in HF Space Secrets
if [ -z "${DJANGO_SECRET_KEY:-}" ]; then
    DJANGO_SECRET_KEY="$(python3 -c 'import secrets; print(secrets.token_urlsafe(50))')"
    export DJANGO_SECRET_KEY
fi

export DJANGO_ENV="${DJANGO_ENV:-prod}"
export DJANGO_ALLOWED_HOSTS="${DJANGO_ALLOWED_HOSTS:-.hf.space,.pages.dev,ai-forensic-analyst.site,www.ai-forensic-analyst.site,localhost,127.0.0.1}"
export CORS_ALLOWED_ORIGINS="${CORS_ALLOWED_ORIGINS:-https://ai-forensic-analyst.site,https://www.ai-forensic-analyst.site}"
export CSRF_TRUSTED_ORIGINS="${CSRF_TRUSTED_ORIGINS:-https://ai-forensic-analyst.site,https://www.ai-forensic-analyst.site}"
export GUNICORN_BIND="${GUNICORN_BIND:-0.0.0.0:7860}"

# Verify K=3 specialist weights exist; fetch from Zenodo if missing
if ! python3 /app/14_Deployment/scripts/download_models.py --dest "${FORENSIC_ARTIFACT_ROOT:-/app/models}" --verify-only >/dev/null 2>&1; then
    echo "[hf-entrypoint] Downloading K=3 weights from Zenodo (10.5281/zenodo.24940579)..."
    python3 /app/14_Deployment/scripts/download_models.py --dest "${FORENSIC_ARTIFACT_ROOT:-/app/models}" --source zenodo
fi

exec /app/14_Deployment/scripts/backend_entrypoint.sh
