#!/usr/bin/env bash
# Start the Job Tracker on macOS/Linux: backend on :8000, frontend on :5173.
# Usage: ./start.sh   (Ctrl+C stops both)
set -euo pipefail
cd "$(dirname "$0")"

for port in 8000 5173; do
  if lsof -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Port $port is already in use. Is the Job Tracker already running in another terminal?" >&2
    exit 1
  fi
done

uv sync --project backend --quiet
[ -d frontend/node_modules ] || npm --prefix frontend install --no-fund --no-audit

trap 'kill 0' EXIT
uv run --project backend uvicorn job_tracker.main:app \
  --reload --reload-dir backend/src --port 8000 &

# Open the browser only once the API answers.
for _ in $(seq 1 60); do
  curl -fs http://127.0.0.1:8000/api/health >/dev/null 2>&1 && break
  sleep 0.5
done
curl -fs http://127.0.0.1:8000/api/health >/dev/null || { echo "The backend did not start." >&2; exit 1; }

npm --prefix frontend run dev -- --open
