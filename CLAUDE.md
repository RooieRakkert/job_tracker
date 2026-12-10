# Job Tracker: notes for Claude

Local job hunt tracker (FastAPI + SQLite backend in `backend/`, React frontend in `frontend/`).
Principles: YAGNI, KISS, DRY. Lightweight and fast. Cross-platform (Windows + macOS).

## Rules
- **Before finalizing any feature (commit to main, merge, or "done"), run the full test suite
  and make sure it passes:** `.\test.cmd` (Windows) or `./test.sh` (macOS). It runs lint,
  backend pytest, the frontend type check/build and the Playwright end-to-end tests.
- Every feature adds end-to-end tests for its user flows in `frontend/e2e/<feature>.spec.ts`
  (and backend tests in `backend/tests/`). E2E tests use their own temp database and ports.
- Git: commit locally as you go. Push to `origin` only when the user asks. Never commit anything from `data/`.
- `data/` (database, listing backups, resume PDFs) is personal and gitignored. Never commit it.
- The app has **no built-in LLM and no API key**. Claude Code does all language work when
  the user asks, and writes results through the app's API (http://localhost:8000/api, docs at
  `/docs`). Start the app with `start.ps1` / `start.sh` if it isn't running.

## Code layout (keep it consistent)
- `backend/src/job_tracker/`: `models.py` = tables and their editable `*Base` fields; `schemas.py` =
  every other Pydantic model the API accepts/returns; `resume.py` = resume JSON format;
  `listing.py` = HTML/URL parsing; `crud.py` = generic CRUD router; `api/` = one router module
  per area (jobs, applications [history, overview, interviews, tasks], documents, study, profile).
  A new simple resource = `*Base` + table in models.py + one `crud_router(...)` line in its api module.
- `frontend/src/`: `features/<area>/` (jobs, tracker, documents, study) hold pages and their
  components; `shared/` holds what several features use (api client, ui classes, Layout, Markdown,
  Hint). Shared Tailwind class strings live in `shared/ui.ts`, never copied per file.
- Profile photo for the resume: drop a square image at `data/profile/photo.jpg` (gitignored).

## API notes
- Datetimes (e.g. `Interview.scheduled_at`) must include a timezone offset or `Z`.
  Interviews are in Amsterdam time: send e.g. `2026-12-15T14:00:00+01:00`.
- `GET /api/overview` returns every application with its job, history, interviews and tasks.
- Status history is editable and is the source of truth for dates: `POST /api/applications/{id}/history`
  `{status, changed_at}`, `PATCH`/`DELETE /api/status-events/{id}`. The application's current
  status and `applied_on` are recomputed from it, and "Saved" moves back before earlier progress.
  Use this (not `PATCH /api/applications/{id}` status) to record things that happened in the past.
  Store day-only dates at midday, e.g. `2026-12-03T12:00:00+01:00`.

## Workflows the user will prompt
- **"Parse new jobs"**: the app saves each listing (URL fetch, pasted text or saved HTML) as a
  job with a snapshot; only structured page data (JSON-LD, og:title) is prefilled.
  1. `GET /api/jobs/unparsed` returns `[{job, snapshot_id, text}]`: every job without a
     `role_type` or `description`, with the text of its latest listing snapshot.
     (Older backups: `GET /api/jobs/{id}/snapshots`, then `GET /api/snapshots/{id}`.)
  2. For each, `PATCH /api/jobs/{id}` with: company, title, location, region, role_type
     (exactly `Data Science` / `ML Engineering` / `Applied Science`, pick the closest),
     seniority (`Senior` / `Staff` / `Other`), yoe_min/max, tech_stack (list of strings),
     description (clean Markdown: short summary, then responsibilities / requirements as
     bullets). Always set role_type and description, so the job leaves the unparsed list.
     If the listing states a salary and pay_source is empty, also set pay_min/pay_max
     (yearly base) with `pay_source: "listing"`. Never overwrite `pay_source: "manual"`.
- **Pay lookup**: search levels.fyi for the company + role + level in Amsterdam, and PATCH
  pay_min / pay_max (yearly base, EUR) with `pay_source: "levels.fyi"`. Leave blank if unsure.
- **Tailor resume / write cover letter for job N**: read the job and the base resume version,
  then POST a new `/api/resumes` version or `/api/cover-letters` entry. Details below.

## Tailor resume
- **Base version**: a resume version with `job_id: null`. Use the one whose `role_type` matches
  the job, else the one named `Base`. (`GET /api/resumes?role_type=...` lists by role type.)
- **New version**: `POST /api/resumes/{base_id}/duplicate` with
  `{"name": "<Company> - <Job title>", "job_id": N, "role_type": "<job's role_type>"}`, then
  `PATCH /api/resumes/{new_id}` with the tailored `content`. Or POST `/api/resumes` directly with
  `name`, `role_type`, `job_id`, `notes` (what you changed and why) and `content`.
- Then link it: `PATCH /api/applications/{id}` with `{"resume_version_id": new_id}` (find the
  application with `GET /api/applications?job_id=N`). Same for `cover_letter_id`.
- **`content` is a JSON string** (validated; unknown keys are rejected; full schema at
  `GET /api/resumes/schema`; TypeScript type in `frontend/src/features/documents/types.ts`):
  ```json
  {
    "name": "Jane Doe",                       // first word is set in bold
    "headline": "Senior Applied Scientist | ML, Forecasting",
    "photo": null,                            // optional image URL or data: URI
    "contact": {"phone": "", "email": "", "location": "", "linkedin": "", "website": null},
    "summary": ["paragraph", "paragraph"],
    "experience": [{"role": "", "company": "", "start": "2021", "end": "current",
                    "location": null, "description": "one line under the title",
                    "bullets": ["**bold** and *italic* work"]}],
    "education": [{"degree": "", "school": "", "start": "", "end": "", "details": ["Thesis: ..."]}],
    "skills": ["Machine Learning"],
    "technical_skills": [{"name": "Programming", "items": ["Python", "SQL"]}],
    "projects": [{"title": "", "description": null, "date": null, "url": null}],
    "languages": [{"name": "Dutch", "level": "native"}]
  }
  ```
- It must fit **one A4 page**: keep the base's length; tailor by reordering, rewording and
  swapping bullets rather than adding. The editor at `/documents?resume=<id>` warns on overflow.
- **Cover letter**: `POST /api/cover-letters` with `{"job_id": N, "content": "<Markdown>"}`.
  Body only (greeting to sign-off); the template adds name, contact, company and date.
  Markdown subset: paragraphs, `- ` lists, `**bold**`, `*italic*`. Keep it to one page.
- **Add study notes**: add a Markdown file under `study/<area>/<topic>.md`.
