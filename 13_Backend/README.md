# 13_Backend

Django 5 + Django REST Framework backend orchestrating forensic investigations over the `11_AI_Forensic_System` pipeline.

## Architecture

Single-responsibility Django apps under `apps/`:
- `core` — settings validation, exception handling, and 7 rotating log channels
- `forensic_engine` — async/eager case runner wrapping `11_AI_Forensic_System/pipeline.py` with in-memory K=3 model caching
- `api` — 10 canonical REST endpoints under `/api/v1/` (`cases`, `upload`, `status`, `evidence`, `decision`, `explanation`, `report`, `health`, `version`) with rate throttling and structured error envelopes
- `evidence`, `reports`, `health`, `versioning` — domain adapters and registry/provenance resolvers

## Local Development

```bash
cd 13_Backend
cp .env.example .env
python manage.py check
python manage.py runserver 127.0.0.1:8000
```

## Running Tests

```bash
cd 13_Backend
python -m pytest -q
```

See [`architecture.md`](./architecture.md) and [`api_spec/api_spec.md`](./api_spec/api_spec.md) for endpoint schemas and operational details.
