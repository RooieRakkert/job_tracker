# Optional: one container serving the built frontend and the API on :8000.
FROM node:26-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY frontend/ ./
RUN npm run build

FROM ghcr.io/astral-sh/uv:python3.13-trixie-slim
WORKDIR /app
COPY backend/pyproject.toml backend/uv.lock backend/
RUN uv sync --project backend --frozen --no-dev --no-install-project
COPY backend/ backend/
RUN uv sync --project backend --frozen --no-dev
COPY study/ study/
COPY --from=frontend /app/frontend/dist frontend/dist
EXPOSE 8000
CMD ["uv", "run", "--project", "backend", "--no-sync", "uvicorn", "job_tracker.main:app", "--host", "0.0.0.0", "--port", "8000"]
