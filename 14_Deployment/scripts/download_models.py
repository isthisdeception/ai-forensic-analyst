"""Checksum-verified downloader for K=3 trained FastAI specialist exports (`MODEL0001`, `MODEL0003`, `MODEL0004`).

Supports four artifact sources (keeping large `.pkl` binaries out of Git per Policy A.6):
  1. Zenodo (`--source zenodo`, default zero-auth HTTPS from DOI `10.5281/zenodo.24940579`)
  2. Generic HTTPS URL (`--source url --base-url https://...`, e.g. GitHub Release or Hugging Face mirror)
  3. AWS S3 (`--source s3 --s3-uri s3://your-bucket/models` or `S3_MODEL_URI` env var — recommended on EC2)
  4. Kaggle Datasets API (`--source kaggle`, using `KAGGLE_API_TOKEN` or `~/.kaggle/kaggle.json`)

Usage:
  python 14_Deployment/scripts/download_models.py --dest models
  python 14_Deployment/scripts/download_models.py --dest models --source zenodo
  python 14_Deployment/scripts/download_models.py --dest models --source url --base-url https://example.org/models
  python 14_Deployment/scripts/download_models.py --dest models --source s3 --s3-uri s3://my-bucket/models
  python 14_Deployment/scripts/download_models.py --dest models --source kaggle
  python 14_Deployment/scripts/download_models.py --dest models --verify-only
"""

from __future__ import annotations

import argparse
import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from dataclasses import dataclass
from pathlib import Path

DEFAULT_ZENODO_RECORD_ID = "24940579"
DEFAULT_ZENODO_DOI = f"10.5281/zenodo.{DEFAULT_ZENODO_RECORD_ID}"
USER_AGENT = "AI-Forensic-Analyst/1.0.0 (+https://github.com/isthisdeception/ai-forensic-analyst)"


@dataclass(frozen=True)
class ModelArtifact:
    model_id: str
    architecture: str
    filename: str
    kaggle_dataset: str
    expected_sha256: str
    approx_mb: float
    accepted_sha256s: tuple[str, ...] = ()

    def valid_hashes(self) -> tuple[str, ...]:
        return (self.expected_sha256, *self.accepted_sha256s)


K3_MODELS: tuple[ModelArtifact, ...] = (
    ModelArtifact(
        model_id="MODEL0001",
        architecture="ResNet-50",
        filename="MODEL0001_export.pkl",
        kaggle_dataset="isthisdeception/thesis-experiment-artifacts",
        expected_sha256="228495c1fe16cdc06246c985d0209bd416ec63f3b843c8983a2f41b3d40e279a",
        approx_mb=99.8,
    ),
    ModelArtifact(
        model_id="MODEL0003",
        architecture="EfficientNet-B4",
        filename="MODEL0003_export.pkl",
        kaggle_dataset="isthisdeception/thesis-exp0007-artifacts",
        expected_sha256="8bc6b031d0e332b09e62ed079eb9498f1bd26bca23607dfea7de1cdf36573909",
        accepted_sha256s=("c1f1b11f13fba709646c713d10debb4051de6fcd082fb89e3982e318540f16b4",),
        approx_mb=76.6,
    ),
    ModelArtifact(
        model_id="MODEL0004",
        architecture="ViT-B/16",
        filename="MODEL0004_export.pkl",
        kaggle_dataset="isthisdeception/thesis-exp0008-artifacts",
        expected_sha256="3fce14e32dcdf32672ce874b453673c253351856ff054c0d249b7ab61f012185",
        accepted_sha256s=("9fc536976e03b0ca6f0d5be899fc8b142dc91bc571a5daa7d33a559672c5bc39",),
        approx_mb=330.6,
    ),
)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_artifact(dest: Path, art: ModelArtifact) -> bool:
    target = dest / art.filename
    if not target.is_file():
        print(f"[MISSING] {art.model_id} ({art.architecture}): {target}")
        return False
    actual = sha256_file(target)
    if actual not in art.valid_hashes():
        print(
            f"[CHECKSUM MISMATCH] {art.filename}: expected {art.expected_sha256[:16]}..., got {actual[:16]}..."
        )
        return False
    size_mb = target.stat().st_size / (1024 * 1024)
    print(f"[OK] {art.model_id} ({art.architecture}): {target.name} ({size_mb:.1f} MB, SHA-256 verified)")
    return True


def download_from_https(dest: Path, art: ModelArtifact, url: str, label: str = "HTTPS") -> None:
    target = dest / art.filename
    print(f"[{label}] Downloading {url} (~{art.approx_mb} MB) -> {target} ...")
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    tmp_path = target.with_suffix(target.suffix + ".part")
    try:
        with urllib.request.urlopen(req, timeout=300) as resp, tmp_path.open("wb") as out:
            downloaded = 0
            while True:
                chunk = resp.read(1 << 20)
                if not chunk:
                    break
                out.write(chunk)
                downloaded += len(chunk)
        shutil.move(str(tmp_path), str(target))
    except Exception:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
        raise


def zenodo_file_url(record_id: str, filename: str) -> str:
    clean_id = record_id.strip().rstrip("/")
    if clean_id.startswith("10.5281/zenodo."):
        clean_id = clean_id.split("zenodo.", 1)[1]
    return f"https://zenodo.org/records/{clean_id}/files/{filename}?download=1"


def download_from_zenodo(dest: Path, art: ModelArtifact, record_id: str) -> None:
    url = zenodo_file_url(record_id, art.filename)
    download_from_https(dest, art, url, label=f"Zenodo:{record_id}")


def download_from_s3(dest: Path, art: ModelArtifact, s3_uri: str) -> None:
    src = f"{s3_uri.rstrip('/')}/{art.filename}"
    target = dest / art.filename
    print(f"[S3] Downloading {src} -> {target} ...")
    subprocess.run(["aws", "s3", "cp", src, str(target)], check=True)


def download_from_kaggle(dest: Path, art: ModelArtifact) -> None:
    target = dest / art.filename
    print(f"[Kaggle] Downloading {art.kaggle_dataset}:{art.filename} (~{art.approx_mb} MB) ...")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            [
                "kaggle",
                "datasets",
                "download",
                "-d",
                art.kaggle_dataset,
                "-f",
                art.filename,
                "-p",
                tmp,
                "--unzip",
            ],
            check=True,
        )
        found = list(Path(tmp).rglob(art.filename))
        if not found:
            raise FileNotFoundError(
                f"Downloaded Kaggle archive for {art.kaggle_dataset} did not contain {art.filename}"
            )
        shutil.move(str(found[0]), str(target))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Download and SHA-256 verify K=3 specialist exports.")
    parser.add_argument("--dest", default="models", help="Target directory for .pkl model exports (default: models)")
    parser.add_argument(
        "--source",
        choices=("auto", "zenodo", "url", "s3", "kaggle"),
        default="auto",
        help="Artifact source: auto (S3 if S3_MODEL_URI set, else Zenodo zero-auth HTTPS), zenodo, url, s3, or kaggle",
    )
    parser.add_argument(
        "--zenodo-record",
        default=os.environ.get("ZENODO_RECORD_ID", DEFAULT_ZENODO_RECORD_ID),
        help=f"Zenodo record ID or DOI (default: {DEFAULT_ZENODO_RECORD_ID} / {DEFAULT_ZENODO_DOI})",
    )
    parser.add_argument(
        "--base-url",
        default=os.environ.get("MODEL_BASE_URL", ""),
        help="Base HTTPS URL for --source url (files fetched from <base-url>/<filename>)",
    )
    parser.add_argument("--s3-uri", default=os.environ.get("S3_MODEL_URI", ""), help="AWS S3 prefix (s3://bucket/prefix)")
    parser.add_argument(
        "--models",
        default="MODEL0001,MODEL0003,MODEL0004",
        help="Comma-separated subset of model IDs to fetch (default: all K=3)",
    )
    parser.add_argument("--verify-only", action="store_true", help="Only verify local files without downloading")
    args = parser.parse_args(argv)

    dest = Path(args.dest).resolve()
    dest.mkdir(parents=True, exist_ok=True)
    requested = {m.strip().upper() for m in args.models.split(",") if m.strip()}
    selected = [art for art in K3_MODELS if art.model_id in requested]
    if not selected:
        print(f"No matching models in {requested}; valid IDs: {[m.model_id for m in K3_MODELS]}", file=sys.stderr)
        return 2

    source = args.source
    if source == "auto":
        if args.s3_uri:
            source = "s3"
        elif args.base_url:
            source = "url"
        else:
            source = "zenodo"

    all_ok = True
    for art in selected:
        if verify_artifact(dest, art):
            continue
        if args.verify_only:
            all_ok = False
            continue
        try:
            if source == "zenodo":
                download_from_zenodo(dest, art, args.zenodo_record)
            elif source == "url":
                if not args.base_url:
                    raise ValueError("--base-url or MODEL_BASE_URL is required for --source url")
                download_from_https(dest, art, f"{args.base_url.rstrip('/')}/{art.filename}", label="HTTPS")
            elif source == "s3":
                if not args.s3_uri:
                    raise ValueError("--s3-uri or S3_MODEL_URI is required for --source s3")
                download_from_s3(dest, art, args.s3_uri)
            else:
                download_from_kaggle(dest, art)
        except Exception as exc:
            print(f"[FAILED] Could not download {art.model_id}: {exc}", file=sys.stderr)
            all_ok = False
            continue
        if not verify_artifact(dest, art):
            all_ok = False

    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
