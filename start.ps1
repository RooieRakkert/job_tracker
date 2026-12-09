# Start the Job Tracker on Windows: backend on :8000, frontend on :5173.
# Usage: .\start.cmd   (or .\start.ps1; Ctrl+C stops both)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

foreach ($port in 8000, 5173) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
        Write-Host "Port $port is already in use. Is the Job Tracker already running in another terminal?" -ForegroundColor Red
        Write-Host "Close that terminal (or stop the old process) and run this again." -ForegroundColor Red
        exit 1
    }
}

uv sync --project backend --quiet
if (-not (Test-Path frontend/node_modules)) { npm --prefix frontend install --no-fund --no-audit }

$backend = Start-Process uv -NoNewWindow -PassThru -ArgumentList @(
    'run', '--project', 'backend', 'uvicorn', 'job_tracker.main:app',
    '--reload', '--reload-dir', 'backend/src', '--port', '8000'
)
try {
    # Open the browser only once the API answers, so the app never loads before the backend.
    $ready = $false
    for ($i = 0; $i -lt 60 -and -not $backend.HasExited; $i++) {
        try { $ready = (Invoke-RestMethod http://127.0.0.1:8000/api/health -TimeoutSec 1).ok; break } catch { Start-Sleep -Milliseconds 500 }
    }
    if (-not $ready) {
        Write-Host "The backend did not start. See the error above." -ForegroundColor Red
        exit 1
    }
    npm --prefix frontend run dev -- --open
} finally {
    taskkill /PID $backend.Id /T /F *> $null
}
