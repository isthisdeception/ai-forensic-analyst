param(
    [Parameter(Mandatory = $true)]
    [string]$HfUsername,

    [string]$SpaceName = "ai-forensic-analyst"
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$StageDir = Join-Path $env:TEMP "hf-space-$SpaceName"

Write-Host "==> Staging Hugging Face Space ($HfUsername/$SpaceName) in $StageDir ..." -ForegroundColor Cyan
if (Test-Path $StageDir) {
    Remove-Item -Recurse -Force $StageDir
}

git clone "https://huggingface.co/spaces/$HfUsername/$SpaceName" $StageDir

$PathsToCopy = @(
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
)

foreach ($RelPath in $PathsToCopy) {
    $SrcPath = Join-Path $RepoRoot $RelPath
    $DstPath = Join-Path $StageDir $RelPath
    $Parent = Split-Path -Parent $DstPath
    if (-not (Test-Path $Parent)) {
        New-Item -ItemType Directory -Force -Path $Parent | Out-Null
    }
    Copy-Item -Recurse -Force $SrcPath $DstPath
}

Copy-Item -Force (Join-Path $RepoRoot "14_Deployment\Dockerfile.hf") (Join-Path $StageDir "Dockerfile")
Copy-Item -Force (Join-Path $RepoRoot "14_Deployment\huggingface\README_HF_SPACE.md") (Join-Path $StageDir "README.md")

# Clean local runtime artifacts / caches from staging copy
Get-ChildItem -Path $StageDir -Recurse -Force -Include "__pycache__", "*.pyc", "db.sqlite3" | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
if (Test-Path (Join-Path $StageDir "13_Backend\media")) {
    Remove-Item -Recurse -Force (Join-Path $StageDir "13_Backend\media")
}

Push-Location $StageDir
try {
    git add .
    git commit -m "Deploy AI Forensic Analyst v1.0.0 K=3 backend on HF Spaces"
    git push
    Write-Host "==> Pushed successfully! Check build logs at: https://huggingface.co/spaces/$HfUsername/$SpaceName" -ForegroundColor Green
}
finally {
    Pop-Location
}
