#!/usr/bin/env bash
# Enable Let's Encrypt HTTPS on an AWS EC2 deployment managed by `14_Deployment/docker-compose.yml`.
# Prerequisite: DNS A record for <domain> already points to this EC2 public IP, and Security Group allows TCP 80 & 443.
# Usage:
#   bash 14_Deployment/scripts/enable_https_certbot.sh forensics.example.com admin@example.com

set -euo pipefail

DOMAIN="${1:?Usage: enable_https_certbot.sh <domain> <email>}"
EMAIL="${2:?Usage: enable_https_certbot.sh <domain> <email>}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

cd "${DEPLOY_DIR}"

PROJECT_SLUG="$(basename "${DEPLOY_DIR}" | tr '[:upper:]' '[:lower:]')"

echo "=== [1/3] Requesting Let's Encrypt certificate for ${DOMAIN} ==="
sudo docker run --rm \
  -v "${PROJECT_SLUG}_certbot_www:/var/www/certbot" \
  -v "${PROJECT_SLUG}_certbot_conf:/etc/letsencrypt" \
  certbot/certbot certonly --webroot \
  --webroot-path /var/www/certbot \
  --email "${EMAIL}" --agree-tos --no-eff-email \
  -d "${DOMAIN}"

echo "=== [2/3] Generating Nginx HTTPS config for ${DOMAIN} ==="
sed "s/__DOMAIN__/${DOMAIN}/g" nginx/ssl.conf.template > nginx/default.conf

echo "=== [3/3] Rebuilding frontend container with TLS enabled ==="
sudo docker compose --env-file .env.production up -d --build frontend

echo "HTTPS enabled! Test: https://${DOMAIN}/api/v1/health"
echo "Tip: Add a monthly cron job to renew certificates and reload nginx:"
echo "  0 3 1 * * docker run --rm -v $(basename "${DEPLOY_DIR}")_certbot_www:/var/www/certbot -v $(basename "${DEPLOY_DIR}")_certbot_conf:/etc/letsencrypt certbot/certbot renew && docker exec ai-forensic-frontend nginx -s reload"
