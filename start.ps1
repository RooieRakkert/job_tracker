# Start the Job Tracker on Windows: backend on :8000, frontend on :5173.
# Usage: .\start.ps1   (Ctrl+C stops both)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not (Test-Path .env)) { Copy-Item .env.example .env }
uv sync --project backend --quiet
if (-not (Test-Path frontend/node_modules)) { npm --prefix frontend install --no-fund --no-audit }

$backend = Start-Process uv -NoNewWindow -PassThru -ArgumentList @(
    'run', '--project', 'backend', 'uvicorn', 'job_tracker.main:app',
    '--reload', '--reload-dir', 'backend/src', '--port', '8000'
)
try {
    npm --prefix frontend run dev -- --open
} finally {
    taskkill /PID $backend.Id /T /F *> $null
}
