# Job Tracker: notes for Claude

Local job hunt tracker (FastAPI + SQLite backend in `backend/`, React frontend in `frontend/`).
Principles: YAGNI, KISS, DRY. Lightweight and fast. Cross-platform (Windows + macOS).

## Rules
- **Before finalizing any feature (commit to main, merge, or "done"), run the full test suite
  and make sure it passes:** `.\test.ps1` (Windows) or `./test.sh` (macOS). It runs lint,
  backend pytest, the frontend type check/build and the Playwright end-to-end tests.
- Every feature adds end-to-end tests for its user flows in `frontend/e2e/<feature>.spec.ts`
  (and backend tests in `backend/tests/`). E2E tests use their own temp database and ports.
- Local git only. Never add a remote or push.
- `data/` (database, listing backups, resume PDFs) is personal and gitignored. Never commit it.
- The app has **no built-in LLM and no API key**. Claude Code does all language work when
  Bouke asks, and writes results through the app's API (http://localhost:8000/api, docs at
  `/docs`). Start the app with `start.ps1` / `start.sh` if it isn't running.

## Workflows Bouke will prompt
- **"Parse new jobs"**: the app saves each listing (URL fetch, pasted text or saved HTML) as a
  job with a snapshot. Find jobs whose `description` is empty, read their snapshot text, and
  PATCH `/api/jobs/{id}` with: company, title, location, region, role_type (Data Science /
  ML Engineering / Applied Science), seniority, yoe_min/max, tech_stack, description (Markdown).
- **Pay lookup**: search levels.fyi for the company + role + level in Amsterdam, and PATCH
  pay_min / pay_max (yearly base, EUR) with `pay_source: "levels.fyi"`. Leave blank if unsure.
- **Tailor resume / write cover letter for job N**: read the job and the base resume version,
  then POST a new `/api/resumes` version or `/api/cover-letters` entry.
- **Add study notes**: add a Markdown file under `study/<area>/<topic>.md`.
