import { defineConfig } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// End-to-end tests run the real backend and frontend against a fresh, throwaway database
// on their own ports, so they never touch your data or a running dev server.
// Override with E2E_API_PORT / E2E_WEB_PORT to run several checkouts' suites at once.
const API_PORT = Number(process.env.E2E_API_PORT ?? 8010)
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5180)

// The config is also loaded by test workers: create the temp data dir only once.
if (!process.env.E2E_DATA_DIR) process.env.E2E_DATA_DIR = mkdtempSync(join(tmpdir(), 'job_tracker_e2e_'))

export default defineConfig({
  testDir: './e2e',
  workers: 1, // tests share one database
  reporter: [['list']],
  use: { baseURL: `http://localhost:${WEB_PORT}`, trace: 'retain-on-failure' },
  webServer: [
    {
      command: `uv run --project ../backend uvicorn job_tracker.main:app --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { DATA_DIR: process.env.E2E_DATA_DIR, FRONTEND_DIST: join(tmpdir(), 'no-dist') },
      reuseExistingServer: false,
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort --bypass-lock`, // also fine while your dev server runs
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PORT: String(API_PORT) },
      reuseExistingServer: false,
    },
  ],
})
