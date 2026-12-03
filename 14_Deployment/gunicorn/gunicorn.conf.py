"""Production Gunicorn configuration for AI Forensic Analyst Django backend (`13_Backend`).

Sized for CPU PyTorch/FastAI inference with in-memory model caching:
- Default 1 worker x 4 threads keeps K=3 RAM under ~1.8 GB (fits AWS t3.medium 4 GB RAM).
- Scale to GUNICORN_WORKERS=2 on AWS t3.large (8 GB RAM) or larger.
"""

from __future__ import annotations

import os

bind = os.getenv("GUNICORN_BIND", "0.0.0.0:8000")
worker_class = "gthread"
workers = int(os.getenv("GUNICORN_WORKERS", "1"))
threads = int(os.getenv("GUNICORN_THREADS", "4"))
timeout = int(os.getenv("GUNICORN_TIMEOUT", "180"))
graceful_timeout = 30
keepalive = 5
max_requests = 0  # Keep cached PyTorch models warm in memory across requests
accesslog = "-"
errorlog = "-"
loglevel = os.getenv("GUNICORN_LOG_LEVEL", "info")
forwarded_allow_ips = "*"
