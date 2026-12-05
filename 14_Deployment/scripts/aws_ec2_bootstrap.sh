#!/usr/bin/env bash
# One-command AWS EC2 (Ubuntu 22.04 / 24.04 LTS) bootstrap for AI Forensic Analyst Web Platform.
# Usage on a fresh EC2 instance:
#   curl -fsSL https://raw.githubusercontent.com/isthisdeception/ai-forensic-analyst/main/14_Deployment/scripts/aws_ec2_bootstrap.sh | bash
# Or from a cloned repo:
#   bash 14_Deployment/scripts/aws_ec2_bootstrap.sh [DOMAIN_OR_IP] [S3_MODEL_URI]

set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/isthisdeception/ai-forensic-analyst.git}"
APP_DIR="${APP_DIR:-/opt/ai-forensic-analyst}"
CUSTOM_HOST="${1:-}"
S3_MODEL_URI="${2:-${S3_MODEL_URI:-}}"

echo "=== [1/6] Installing system packages & Docker Engine ==="
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl git openssl unzip python3

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "${USER}" || true
fi

echo "=== [2/6] Configuring 4 GB swap safety net (prevents OOM on t3.medium during K=3 inference) ==="
if [ ! -f /swapfile ]; then
  sudo fallocate -l 4G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=4096
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "=== [3/6] Cloning / updating repository at ${APP_DIR} ==="
if [ ! -d "${APP_DIR}/.git" ]; then
  sudo mkdir -p "${APP_DIR}"
  sudo chown -R "${USER}:${USER}" "${APP_DIR}"
  git clone --depth 1 "${REPO_URL}" "${APP_DIR}"
else
  git -C "${APP_DIR}" fetch origin main
  git -C "${APP_DIR}" reset --hard origin/main
fi

cd "${APP_DIR}"
mkdir -p models
GIT_SHA="$(git rev-parse --short HEAD)"

echo "=== [4/6] Detecting EC2 public IP and writing 14_Deployment/.env.production ==="
IMDS_TOKEN="$(curl -sX PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 60" || true)"
PUBLIC_IP=""
if [ -n "${IMDS_TOKEN}" ]; then
  PUBLIC_IP="$(curl -sH "X-aws-ec2-metadata-token: ${IMDS_TOKEN}" http://169.254.169.254/latest/meta-data/public-ipv4 || true)"
fi
if [ -z "${PUBLIC_IP}" ]; then
  PUBLIC_IP="$(curl -s https://checkip.amazonaws.com || echo '127.0.0.1')"
fi
PUBLIC_IP="$(echo "${PUBLIC_IP}" | tr -d '[:space:]')"

HOST_LIST="localhost,127.0.0.1,${PUBLIC_IP}"
ORIGIN_LIST="http://localhost,http://${PUBLIC_IP}"
if [ -n "${CUSTOM_HOST}" ] && [ "${CUSTOM_HOST}" != "${PUBLIC_IP}" ]; then
  HOST_LIST="${HOST_LIST},${CUSTOM_HOST}"
  ORIGIN_LIST="${ORIGIN_LIST},http://${CUSTOM_HOST},https://${CUSTOM_HOST}"
fi

ENV_FILE="${APP_DIR}/14_Deployment/.env.production"
if [ ! -f "${ENV_FILE}" ]; then
  SECRET_KEY="$(openssl rand -hex 32)"
  cat > "${ENV_FILE}" <<EOF
DJANGO_ENV=prod
DJANGO_SECRET_KEY=${SECRET_KEY}
DJANGO_DEBUG=false
DJANGO_ALLOWED_HOSTS=${HOST_LIST}
CORS_ALLOWED_ORIGINS=${ORIGIN_LIST}
CSRF_TRUSTED_ORIGINS=${ORIGIN_LIST}
FORENSIC_MODEL_ID=MODEL0001
FORENSIC_SPECIALIST_MODELS=MODEL0001,MODEL0003,MODEL0004
FORENSIC_DEFAULT_ANALYSIS_MODE=k3
FORENSIC_DEVICE=cpu
FORENSIC_ASYNC_MODE=thread
FORENSIC_MAX_UPLOAD_BYTES=20971520
FORENSIC_THROTTLE_UPLOAD=30/min
FORENSIC_THROTTLE_ANON=240/min
GUNICORN_WORKERS=1
GUNICORN_THREADS=4
GUNICORN_TIMEOUT=180
GIT_COMMIT=${GIT_SHA}
MODELS_HOST_DIR=../models
EOF
  chmod 600 "${ENV_FILE}"
  echo "Created ${ENV_FILE} with auto-generated DJANGO_SECRET_KEY."
else
  sed -i "s/^GIT_COMMIT=.*/GIT_COMMIT=${GIT_SHA}/" "${ENV_FILE}" || true
  echo "Preserved existing ${ENV_FILE} and updated GIT_COMMIT=${GIT_SHA}."
fi

echo "=== [5/6] Syncing K=3 model weights (optional if S3_MODEL_URI provided) ==="
if [ -n "${S3_MODEL_URI}" ]; then
  python3 14_Deployment/scripts/download_models.py --dest "${APP_DIR}/models" --source s3 --s3-uri "${S3_MODEL_URI}"
else
  python3 14_Deployment/scripts/download_models.py --dest "${APP_DIR}/models" --verify-only || \
    echo "NOTE: Place MODEL0001_export.pkl, MODEL0003_export.pkl, MODEL0004_export.pkl into ${APP_DIR}/models/ (or run download_models.py) for live neural inference."
fi

echo "=== [6/6] Building and starting Docker Compose stack ==="
cd "${APP_DIR}/14_Deployment"
sudo docker compose --env-file .env.production up -d --build

echo "Waiting for backend healthcheck..."
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1/api/v1/health" >/dev/null 2>&1; then
    echo "SUCCESS! AI Forensic Analyst is live:"
    echo "  Web UI:  http://${CUSTOM_HOST:-${PUBLIC_IP}}/"
    echo "  Health:  http://${CUSTOM_HOST:-${PUBLIC_IP}}/api/v1/health"
    echo "  Version: http://${CUSTOM_HOST:-${PUBLIC_IP}}/api/v1/version"
    exit 0
  fi
  sleep 2
done

echo "WARNING: Stack started, check logs with: sudo docker compose logs -f"
exit 1
