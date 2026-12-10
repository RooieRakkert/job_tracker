# Job Tracker

A local web app to run a job hunt (built for Senior / Staff Data Scientist, ML Engineer and
Applied Scientist roles, easy to adapt): save listings with an offline backup, follow every
application on a timeline of status steps and tasks, plan interviews on a calendar, write
tailored one-page resumes and cover letters, and keep study notes. Everything runs and is
stored on your own machine. No account, no cloud, no API key.

- **Jobs**: add by link, pasted text or saved HTML page. The full listing is backed up locally.
- **Tracker**: matrix of all applications, calendar (month / week) and a Gantt-style timeline.
- **Application tab**: status history and tasks over time, interviews with prep and notes.
- **Resume & letters**: A4 resume template (JSON content, optional profile photo), cover
  letters, export to PDF through the browser's print dialog.
- **Study**: your Markdown notes in `study/`, with search, math and code highlighting.

## Quick start

1. Install the prerequisites (once per machine).

   **Windows** (PowerShell):

   ```powershell
   winget install Git.Git astral-sh.uv OpenJS.NodeJS.LTS
   ```

   **macOS** (with [Homebrew](https://brew.sh)):

   ```bash
   brew install git uv node
   ```

   Linux: install Git, [uv](https://docs.astral.sh/uv/) and Node.js 20+ from your package
   manager. uv downloads the right Python (3.13) by itself. Open a **new terminal** afterwards
   so the tools are on your PATH.

2. Get the code and start it.

   ```bash
   git clone https://github.com/RooieRakkert/job_tracker.git
   cd job_tracker
   ```

   ```powershell
   .\start.cmd      # Windows (PowerShell, Command Prompt, or double-click it)
   ```

   ```bash
   ./start.sh       # macOS / Linux
   ```

The first start installs the dependencies (a minute or two), then starts the API on
http://localhost:8000 and opens the app on http://localhost:5173. Press Ctrl+C to stop both.
`start.cmd` runs `start.ps1` without you having to change Windows' script execution policy.

**Docker instead (optional):** `docker compose up --build`, then open http://localhost:8000.

### Troubleshooting

- *"Port 8000 / 5173 is already in use"*: the app is already running in another terminal.
- *The page says it can't reach the backend*: wait a few seconds, it retries by itself. If it
  persists, look for an error in the terminal where you ran `start`.
- *`uv` or `npm` not found*: open a new terminal after installing, or sign out and in.

## Your data

Your database, listing backups and profile photo live in the `data/` folder, which is
**gitignored**, so nothing personal is ever committed. To move to another machine, copy `data/`.

- **Profile photo on your resume**: put a square JPEG/PNG at `data/profile/photo.jpg`.
- **Resume content**: edit the JSON in *Resume & letters* (format in `CLAUDE.md`), then
  *Export PDF*. It is designed to fit one A4 page.
- **Study notes**: add Markdown files under `study/<area>/<topic>.md`.

## Working with Claude Code (optional)

The app has no built-in LLM. If you use [Claude Code](https://claude.com/claude-code) in this
folder, it can parse saved listings, look up pay, and tailor resumes and cover letters by
reading and writing the app's API. The workflows are described in `CLAUDE.md`. Without it the
app works fine; you fill in job details and documents by hand.

## Project layout

| Path | What |
| --- | --- |
| `backend/src/job_tracker/` | FastAPI + SQLite (SQLModel). `models.py` tables, `schemas.py` API models, `api/` one router per area, `listing.py` listing parsing, `resume.py` resume format. |
| `frontend/src/` | React + Vite + Tailwind. `features/` (jobs, tracker, documents, study) and `shared/`. |
| `frontend/e2e/` | Playwright end-to-end tests. |
| `study/` | Study notes as Markdown files. |
| `data/` | Your local data (gitignored). |

## Development

Run everything (lint, backend tests, type check and build, browser end-to-end tests) with one
command. Always run it before committing a feature:

```powershell
.\test.cmd       # Windows
```

```bash
./test.sh        # macOS / Linux
```

End-to-end tests use a throwaway database and their own ports (8010 / 5180), so your data is
never touched and the app can keep running. API docs while the app runs: http://localhost:8000/docs
