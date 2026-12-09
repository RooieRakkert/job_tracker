# Job Tracker

A local web app to track job applications for Senior / Staff Data Scientist, ML Engineer
and Applied Scientist roles in Amsterdam: listings with offline backups, an application
matrix, interviews and tasks on a calendar, tailored resumes and cover letters, and study
notes. Everything runs and is stored on your own machine.

## Setup (once per machine)

You need **Git**, **uv** (Python) and **Node.js LTS**. uv installs the right Python by itself.

**Windows** (PowerShell):

```powershell
winget install Git.Git astral-sh.uv OpenJS.NodeJS.LTS
```

**macOS** (with [Homebrew](https://brew.sh)):

```bash
brew install git uv node
```

Open a new terminal afterwards so the tools are on your PATH.

## Run

```powershell
.\start.cmd      # Windows (PowerShell or Command Prompt, or double-click it)
./start.sh       # macOS / Linux
```

`start.cmd` runs `start.ps1` without needing to change Windows' script execution policy.

The script installs dependencies on first run, starts
the API on http://localhost:8000 and opens the app on http://localhost:5173.
Ctrl+C stops both.

**Docker (optional):** `docker compose up --build`, then open http://localhost:8000.

## Working with Claude

The app has no built-in LLM and needs no API key. Parsing listings, looking up pay, and
tailoring resumes and cover letters is done by prompting Claude Code in this repo, which
reads and writes the app's data through its API. See `CLAUDE.md` for the workflows.

## Layout

| Path | What |
| --- | --- |
| `backend/` | FastAPI + SQLite (SQLModel). Schema in `src/job_tracker/models.py`. |
| `frontend/` | React + Vite + Tailwind. Proxies `/api` to the backend in dev. |
| `study/` | Study notes as Markdown files. Add a file to add a topic. |
| `data/` | Your local database and listing backups. **Gitignored**, not synced by Git. |

To move your data to another machine, copy the `data/` folder.

## Development

Run the full test suite (lint, backend tests, type check, browser end-to-end tests) with
one command. Always run it before finalizing a feature:

```powershell
.\test.cmd       # Windows
./test.sh        # macOS / Linux
```

End-to-end tests live in `frontend/e2e/` and run against a throwaway database, so your
data is never touched.

API docs: http://localhost:8000/docs
