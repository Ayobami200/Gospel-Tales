# GospelTales

AI-powered film and video production management platform for creative studios.

## Monorepo Structure

* `apps/api`: Python FastAPI backend, SQLAlchemy 2.x async, Alembic, PostgreSQL, Redis, Celery.
* `apps/web`: Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui (Base UI + Nova preset).
* `docker-compose.yml`: Local PostgreSQL 16 and Redis 7 services.

## Local Development Setup

### 1. Start Infrastructure
Ensure Docker Desktop is running:
```bash
docker compose up -d
```

### 2. Backend (apps/api)
```bash
cd apps/api
# Run Alembic migrations
.\.venv\Scripts\alembic upgrade head

# Seed standard roles
.\.venv\Scripts\python -m app.db.seed

# Start API server
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```
Swagger UI is accessible at `http://localhost:8000/docs`.

### 3. Frontend (apps/web)
```bash
cd apps/web
pnpm install
pnpm run dev
```
Accessible at `http://localhost:3000`.
