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
.\start.ps1      # Windows
./start.sh       # macOS / Linux
```

If Windows refuses to run scripts, allow your own local scripts once with
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

The script creates `.env` from `.env.example`, installs dependencies on first run, starts
the API on http://localhost:8000 and opens the app on http://localhost:5173.
Ctrl+C stops both.

**Docker (optional):** `docker compose up --build`, then open http://localhost:8000.

## Anthropic API key

LLM features (job extraction, resume and cover letter drafting) need an Anthropic API key.
Open `.env` and set `ANTHROPIC_API_KEY=...`. The `.env` file is gitignored: never commit
it or paste the key anywhere else. See
[API key best practices](https://support.claude.com/en/articles/9767949-api-key-best-practices-keep-your-keys-safe-and-secure).

## Layout

| Path | What |
| --- | --- |
| `backend/` | FastAPI + SQLite (SQLModel). Schema in `src/job_tracker/models.py`. |
| `frontend/` | React + Vite + Tailwind. Proxies `/api` to the backend in dev. |
| `study/` | Study notes as Markdown files. Add a file to add a topic. |
| `data/` | Your local database and listing backups. **Gitignored**, not synced by Git. |

To move your data to another machine, copy the `data/` folder.

## Development

```bash
cd backend
uv run pytest        # tests
uv run ruff check .  # lint
```

API docs: http://localhost:8000/docs
