# AWS EC2 Production Deployment Guide — AI Forensic Analyst Web Platform

This guide deploys the full-stack **AI Forensic Analyst** (`12_Web` React + `13_Backend` Django/Gunicorn + `11_AI_Forensic_System` K=3 Multi-Specialist pipeline + Nginx reverse proxy) onto a single **AWS EC2** instance via Docker Compose.

---

## 1. Recommended AWS EC2 Sizing

| Workload | Instance Type | vCPU / RAM | EBS Volume | Notes |
|---|---|---|---|---|
| **Thesis Demo & K=3 CPU (Cost-Effective)** | `t3.medium` | 2 vCPU / 4 GB RAM | 30 GB `gp3` | Uses 1 Gunicorn worker × 4 threads + 4 GB swap safety net (`aws_ec2_bootstrap.sh`) |
| **Smooth Multi-User K=3 Production** | `t3.large` | 2 vCPU / 8 GB RAM | 30 GB `gp3` | Holds all 3 cached backbones (`MODEL0001`, `MODEL0003`, `MODEL0004`) comfortably in RAM (`GUNICORN_WORKERS=2`) |

**OS Image:** Ubuntu Server 24.04 LTS (64-bit x86).

### Security Group Inbound Rules
| Type | Protocol | Port | Source |
|---|---|---|---|
| SSH | TCP | `22` | My IP |
| HTTP | TCP | `80` | `0.0.0.0/0` (public web + Let's Encrypt ACME) |
| HTTPS | TCP | `443` | `0.0.0.0/0` (when custom domain TLS is enabled) |

*(Port `8000` stays internal inside the Docker network — never expose Gunicorn directly.)*

---

## 2. One-Command EC2 Bootstrap

SSH into your EC2 instance (`ssh -i your-key.pem ubuntu@<EC2_PUBLIC_IP>`) and run:

```bash
git clone https://github.com/isthisdeception/ai-forensic-analyst.git /opt/ai-forensic-analyst
cd /opt/ai-forensic-analyst
bash 14_Deployment/scripts/aws_ec2_bootstrap.sh
```

What `aws_ec2_bootstrap.sh` does automatically:
1. Installs Docker Engine + Docker Compose plugin.
2. Creates a 4 GB `/swapfile` safety net for CPU PyTorch inference.
3. Detects the EC2 public IP via IMDSv2 and generates `14_Deployment/.env.production` with a cryptographic `DJANGO_SECRET_KEY`.
4. Builds `Dockerfile.backend` (CPU-only PyTorch + FastAI + timm + OpenCV + Django + Gunicorn) and `Dockerfile.frontend` (Vite production bundle + Nginx reverse proxy).
5. Starts both containers with persistent Docker volumes (`forensic_cases`, `forensic_logs`, `forensic_registries`) and verifies `GET /api/v1/health`.

---

## 3. Mounting K=3 Trained Model Weights (`~507 MB` total)

Trained `.pkl` exports stay outside Git per Policy A.6. Place these three SHA-256-verified files into `/opt/ai-forensic-analyst/models/`:

| Model ID | Architecture | File | Size | SHA-256 Prefix |
|---|---|---|---|---|
| `MODEL0001` | ResNet-50 | `MODEL0001_export.pkl` | 99.8 MB | `228495c1fe16cdc0...` |
| `MODEL0003` | EfficientNet-B4 | `MODEL0003_export.pkl` | 76.6 MB | `8bc6b031d0e332b0...` |
| `MODEL0004` | ViT-B/16 | `MODEL0004_export.pkl` | 330.6 MB | `3fce14e32dcdf326...` |

### Option A — Download from Private AWS S3 Bucket (Recommended on EC2)
Attach an IAM Role with `s3:GetObject` to EC2, upload the 3 `.pkl` files once to `s3://<your-bucket>/models/`, then run:
```bash
python3 14_Deployment/scripts/download_models.py --dest /opt/ai-forensic-analyst/models --source s3 --s3-uri s3://<your-bucket>/models
```

### Option B — Download Directly from Kaggle
```bash
export KAGGLE_API_TOKEN="<your-kaggle-api-token>"
python3 14_Deployment/scripts/download_models.py --dest /opt/ai-forensic-analyst/models --source kaggle
```

### Option C — Copy via SCP from Local Machine
```bash
scp -i your-key.pem models/MODEL000*_export.pkl ubuntu@<EC2_PUBLIC_IP>:/opt/ai-forensic-analyst/models/
```

Verify checksums and live server recognition:
```bash
python3 14_Deployment/scripts/download_models.py --dest /opt/ai-forensic-analyst/models --verify-only
curl -s http://127.0.0.1/api/v1/version | python3 -m json.tool
```
*(No container rebuild required — `/app/models` is bind-mounted read-only into `backend`.)*

---

## 4. Enable Free HTTPS (Optional Custom Domain)

Once a domain's DNS `A` record points to your EC2 public IP:
1. Add your domain to `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` in `14_Deployment/.env.production` and restart `backend`:
   ```bash
   cd /opt/ai-forensic-analyst/14_Deployment
   sudo docker compose --env-file .env.production up -d backend
   ```
2. Provision Let's Encrypt TLS certificates:
   ```bash
   bash /opt/ai-forensic-analyst/14_Deployment/scripts/enable_https_certbot.sh your-domain.com you@example.com
   ```

---

## 5. Operations, Logs & Updates

```bash
cd /opt/ai-forensic-analyst/14_Deployment

# View live container status & health
sudo docker compose ps

# Follow Gunicorn & Nginx logs
sudo docker compose logs -f --tail=100

# Pull latest Git changes and redeploy with zero volume loss
cd /opt/ai-forensic-analyst && git pull origin main
cd 14_Deployment && sudo docker compose --env-file .env.production up -d --build
```

---

## 6. Automated CI/CD (GitHub Actions → AWS EC2)

Two GitHub Actions workflows automate verification and production delivery:

- **CI (`.github/workflows/ci.yml`):** Runs on every pull request and `main` push (`11_AI_Forensic_System`, `13_Backend`, `17_Automation` config validation, `12_Web` Vitest + Vite build, and `docker compose config`).
- **CD (`.github/workflows/deploy.yml`):** Runs automatically after `CI` passes on `main` (and supports manual `workflow_dispatch` targeting `auto`, `frontend`, `backend`, `both`, or `sync-only`).

Required encrypted GitHub Repository Secrets:
- `EC2_HOST` — EC2 public IP or hostname
- `EC2_USER` — SSH login user (`ubuntu`)
- `EC2_SSH_KEY` — Private PEM key authorized on EC2

On each deploy, the workflow preserves active Let's Encrypt TLS Nginx config (`nginx/default.conf`), rebuilds only services whose source directories changed, waits for both Docker containers to report `healthy`, prunes dangling Docker layers, and runs an external HTTPS smoke test against `/api/v1/health` and `/api/v1/version`.
