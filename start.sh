#!/usr/bin/env bash
# Start the Job Tracker on macOS/Linux: backend on :8000, frontend on :5173.
# Usage: ./start.sh   (Ctrl+C stops both)
set -euo pipefail
cd "$(dirname "$0")"

[ -f .env ] || cp .env.example .env
uv sync --project backend --quiet
[ -d frontend/node_modules ] || npm --prefix frontend install --no-fund --no-audit

trap 'kill 0' EXIT
uv run --project backend uvicorn job_tracker.main:app \
  --reload --reload-dir backend/src --port 8000 &
npm --prefix frontend run dev -- --open
