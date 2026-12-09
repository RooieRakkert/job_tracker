#!/usr/bin/env bash
# Full test suite on macOS/Linux: lint, backend tests, frontend type check/build, browser E2E.
# Usage: ./test.sh     Run it before finalizing any feature.
set -euo pipefail
cd "$(dirname "$0")"

step() { printf '\n== %s\n' "$1"; }

step Install
uv sync --project backend --quiet
[ -d frontend/node_modules ] || npm --prefix frontend install --no-fund --no-audit
(cd frontend && npx playwright install chromium)

step 'Backend lint';  (cd backend && uv run ruff check .)
step 'Backend tests'; (cd backend && uv run pytest -q)
step 'Frontend type check + build'; npm --prefix frontend run build
step 'End-to-end tests'; (cd frontend && npx playwright test)
printf '\nAll tests passed.\n'
