# 14_Deployment

Production containerization, reverse proxy, model provisioning, and AWS EC2 deployment configuration for the **AI Forensic Analyst** web platform (`12_Web` + `13_Backend` + `11_AI_Forensic_System`).

## Contents

| Path | Purpose |
|---|---|
| `Dockerfile.backend` | Python 3.11-slim + CPU PyTorch/FastAI/timm/OpenCV + Django/Gunicorn backend image |
| `Dockerfile.frontend` | Multi-stage Node 20 Vite production build → Nginx 1.27 SPA + `/api/v1/` reverse proxy |
| `docker-compose.yml` | Full-stack orchestration with healthchecks, persistent volumes, and read-only `/app/models` mount |
| `.env.production.example` | Production environment template (copy to `.env.production`; never commit real secrets) |
| `requirements-ml.txt` | CPU-only PyTorch + FastAI + timm + OpenCV runtime dependencies |
| `gunicorn/gunicorn.conf.py` | Thread-pool Gunicorn config sized for cached K=3 CPU inference |
| `nginx/default.conf` | HTTP reverse proxy + SPA routing + gzip + security headers |
| `nginx/ssl.conf.template` | TLS 1.2/1.3 HTTPS Nginx template for Let's Encrypt Certbot |
| `scripts/backend_entrypoint.sh` | Initializes persistent CSV registries and launches Gunicorn |
| `scripts/download_models.py` | SHA-256 verified K=3 model downloader (`MODEL0001`, `MODEL0003`, `MODEL0004`) via AWS S3 or Kaggle |
| `scripts/aws_ec2_bootstrap.sh` | One-command Ubuntu 22.04/24.04 EC2 provisioning & launch script |
| `scripts/enable_https_certbot.sh` | One-command Let's Encrypt HTTPS certificate setup |
| `AWS_EC2_DEPLOYMENT_GUIDE.md` | Step-by-step AWS EC2 deployment & operations manual |

## Local Docker Quick Test

```bash
cp 14_Deployment/.env.production.example 14_Deployment/.env.production
# Set DJANGO_SECRET_KEY in 14_Deployment/.env.production (e.g., 64 hex chars)
cd 14_Deployment
docker compose --env-file .env.production up -d --build
curl http://localhost/api/v1/health
```
