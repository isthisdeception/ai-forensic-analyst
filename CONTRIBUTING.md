# Contributing

Thank you for your interest in contributing to **AI Forensic Analyst**.

## Development Workflow

1. Create a topic branch from `main` (`feat/<topic>`, `fix/<topic>`, `docs/<topic>`, or `chore/<topic>`).
2. Keep changes scoped and add unit or integration tests covering new behavior.
3. Run the verification suite before opening a pull request:
   ```bash
   # Core forensic pipeline & Django backend
   python -m pytest 11_AI_Forensic_System/tests 13_Backend/tests

   # React frontend tests & production build
   cd 12_Web && npm test && npm run build
   ```
4. Open a pull request against `main` describing the motivation, changes, and verification steps.

## Commit Conventions

Use conventional commit prefixes:

- `feat:` new capability or API endpoint
- `fix:` bug fix or regression fix
- `docs:` documentation updates
- `refactor:` code restructuring without behavior change
- `test:` test additions or fixes
- `deployment:` Docker, Nginx, or infrastructure configuration
- `chore:` maintenance, dependencies, or tooling

## Repository Hygiene

- Never commit secrets, `.env` files, SSH keys, raw datasets, or model binaries (`.pkl`, `.pth`, `.onnx`).
- Keep model weights in external artifact storage and reference them via SHA-256 checksums in `14_Deployment/scripts/download_models.py`.
- Any change to calibrated thresholds, fusion rules, or model registries must preserve reproducibility and pass existing regression tests.
