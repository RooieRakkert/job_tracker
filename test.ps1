# Full test suite on Windows: lint, backend tests, frontend type check/build, browser E2E.
# Usage: .\test.ps1     Run it before finalizing any feature.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Invoke-Step($name, [scriptblock]$cmd) {
    Write-Host "`n== $name" -ForegroundColor Cyan
    & $cmd
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: $name" -ForegroundColor Red; exit 1 }
}

Invoke-Step 'Install' {
    uv sync --project backend --quiet
    if (-not (Test-Path frontend/node_modules)) { npm --prefix frontend install --no-fund --no-audit }
    Push-Location frontend; npx playwright install chromium; Pop-Location
}
Invoke-Step 'Backend lint' { Push-Location backend; uv run ruff check .; Pop-Location }
Invoke-Step 'Backend tests' { Push-Location backend; uv run pytest -q; Pop-Location }
Invoke-Step 'Frontend type check + build' { npm --prefix frontend run build }
Invoke-Step 'End-to-end tests' { Push-Location frontend; npx playwright test; Pop-Location }
Write-Host "`nAll tests passed." -ForegroundColor Green
