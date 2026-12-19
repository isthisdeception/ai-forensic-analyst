# Zero-Cost Production Deployment Guide — Hugging Face Spaces + Cloudflare Pages (`$0/month`)

This runbook migrates **`https://ai-forensic-analyst.site`** off AWS EC2 onto a **100% free, zero-credit-card architecture** capable of running the full `K=3` PyTorch/FastAI ensemble (`ResNet-50`, `EfficientNet-B4`, `ViT-B/16`, ~1.26 GB peak RAM) seamlessly under your custom domain:

```text
User Browser -> https://ai-forensic-analyst.site (Cloudflare Pages CDN + Free SSL)
                   ├── Static React 18 SPA (`12_Web/dist`) served at the edge
                   └── `/api/v1/*` proxied via Cloudflare Pages Function (`12_Web/functions/api/v1/[[path]].js`)
                          └── Hugging Face Space (Docker SDK, Free CPU Basic: 2 vCPU / 16 GB RAM, port 7860)
                                 └── Django 5 + Gunicorn + 18-module Forensic Core + Zenodo K=3 Weights
```

---

## Step 1 — Deploy the `K=3` Backend on Hugging Face Spaces (Free 16 GB RAM)

1. Sign in to **[https://huggingface.co/spaces](https://huggingface.co/spaces)** and click **Create new Space**:
   - **Space name:** `ai-forensic-analyst`
   - **License:** `mit`
   - **Select the Space SDK:** **Docker** (choose **Blank** template)
   - **Space hardware:** **CPU basic · 2 vCPU · 16 GB · FREE**
   - **Visibility:** **Public**
2. Clone your empty Space locally (or push from a temporary staging folder) and copy the repository with `14_Deployment/Dockerfile.hf` as the root `Dockerfile` and `14_Deployment/huggingface/README_HF_SPACE.md` as the root `README.md`:
   ```powershell
   # Run from PowerShell outside or inside a temp folder:
   $HF_USER = "<YOUR_HF_USERNAME>"
   $STAGE   = "$env:TEMP\hf-ai-forensic-analyst"
   Remove-Item -Recurse -Force $STAGE -ErrorAction SilentlyContinue
   git clone "https://huggingface.co/spaces/$HF_USER/ai-forensic-analyst" $STAGE

   # Copy minimal backend & forensic core files needed by Dockerfile.hf
   $SRC = "C:\Users\Assaduzzaman\Coding\Artificial Intelligence (thesis)\thesis"
   foreach ($item in @(
       "05_Models\model_registry.csv",
       "06_Experiments\EXP0001\metrics",
       "06_Experiments\EXP0007\metrics",
       "06_Experiments\EXP0008\metrics",
       "08_Evaluation\EVAL0001\confidence_distribution.csv",
       "08_Evaluation\EVAL0001\calibration_summary.csv",
       "11_AI_Forensic_System",
       "13_Backend",
       "14_Deployment\gunicorn",
       "14_Deployment\scripts",
       "14_Deployment\requirements-ml.txt"
   )) {
       $destPath = Join-Path $STAGE $item
       New-Item -ItemType Directory -Force -Path (Split-Path $destPath) | Out-Null
       Copy-Item -Recurse -Force (Join-Path $SRC $item) $destPath
   }
   Copy-Item -Force "$SRC\14_Deployment\Dockerfile.hf" "$STAGE\Dockerfile"
   Copy-Item -Force "$SRC\14_Deployment\huggingface\README_HF_SPACE.md" "$STAGE\README.md"

   # Remove any local runtime caches before pushing
   Remove-Item -Recurse -Force "$STAGE\13_Backend\media", "$STAGE\11_AI_Forensic_System\__pycache__" -ErrorAction SilentlyContinue

   cd $STAGE
   git add .
   git commit -m "Deploy AI Forensic Analyst v1.0.0 K=3 backend on HF Spaces"
   git push
   ```
3. Hugging Face Spaces will build the Docker image, automatically download & SHA-256 verify all three pretrained `K=3` models (~507 MB) from Zenodo (`10.5281/zenodo.24940579`), and expose your direct Space URL:
   ```text
   https://<your-hf-username>-ai-forensic-analyst.hf.space
   ```
4. Verify backend readiness in your browser:
   - `https://<your-hf-username>-ai-forensic-analyst.hf.space/api/v1/health`
   - `https://<your-hf-username>-ai-forensic-analyst.hf.space/api/v1/version` *(confirms 3/3 `MODEL0001`, `MODEL0003`, `MODEL0004` ready)*

---

## Step 2 — Deploy React Frontend & Custom Domain on Cloudflare Pages (`$0/month`)

1. Log in to **[https://dash.cloudflare.com](https://dash.cloudflare.com)** -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
2. Select your GitHub repository **`isthisdeception/ai-forensic-analyst`** and configure build settings:
   - **Production branch:** `main`
   - **Root directory:** `12_Web`
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Under **Environment variables (Production & Preview)**, add:
   - `HF_BACKEND_ORIGIN` = `https://<your-hf-username>-ai-forensic-analyst.hf.space` *(no trailing slash)*
   - *(Leave `VITE_API_BASE_URL` unset so it defaults to `/api/v1`, routed same-origin via `12_Web/functions/api/v1/[[path]].js`!)*
4. Click **Save and Deploy**. Within ~45 seconds your app will deploy cleanly.

---

## Step 3 — Attach Your Live Domain (`ai-forensic-analyst.site`) & Turn Off AWS EC2

1. Inside your Cloudflare Pages project, open the **Custom domains** tab -> click **Set up a custom domain**:
   - Add **`ai-forensic-analyst.site`** (and optionally **`www.ai-forensic-analyst.site`**).
   - If your domain's nameservers are already on Cloudflare, Cloudflare updates the DNS `CNAME` record and issues universal TLS/SSL certificates automatically. (Remember to delete the old AWS EC2 `A` record pointing to the old EC2 IP!)
2. Test **`https://ai-forensic-analyst.site`** in an incognito window:
   - Check landing page health badge (`3/3 Specialists Ready`) and run a test image upload.
3. Add the GitHub Repository Variable so GitHub Actions keeps the free HF Space warm every 12 hours:
   - GitHub Repo -> **Settings** -> **Secrets and variables** -> **Actions** -> **Variables** tab -> **New repository variable**:
     - Name: `HF_SPACE_URL`
     - Value: `https://<your-hf-username>-ai-forensic-analyst.hf.space`
4. **Stop & Terminate AWS EC2** (and release any unused Elastic IP + delete EBS snapshot/volume in the AWS Console so AWS bills `$0.00` going forward!).
