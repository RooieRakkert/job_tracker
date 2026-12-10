"""Study notes: plain Markdown files under study/<area>/<topic>.md. New topics are new files.

Optional front matter at the top of a note overrides the defaults:

    ---
    title: Time Series Forecasting
    summary: ARIMA, ETS, gradient boosting with lags, backtesting.
    ---
"""

import re
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import PlainTextResponse

from ..config import settings

router = APIRouter(prefix="/study", tags=["study"])

_FRONT_MATTER = re.compile(r"\A---\r?\n(.*?)\r?\n---\r?\n?", re.DOTALL)
_MARKUP = re.compile(r"[#*`|$\\>]+|-{3,}")  # stripped from search snippets


def _parse(text: str) -> tuple[dict[str, str], str]:
    """Split simple `key: value` front matter from the Markdown body."""
    match = _FRONT_MATTER.match(text)
    if not match:
        return {}, text
    meta = {}
    for line in match.group(1).splitlines():
        key, sep, value = line.partition(":")
        if sep:
            meta[key.strip().lower()] = value.strip().strip("\"'")
    return meta, text[match.end() :]


def _snippet(body: str, q: str, width: int = 60) -> str:
    i = body.lower().find(q)
    start, end = max(0, i - width), min(len(body), i + len(q) + width)
    text = " ".join(_MARKUP.sub(" ", body[start:end]).split())
    return ("…" if start else "") + text + ("…" if end < len(body) else "")


def _note(root: Path, file: Path, meta: dict[str, str]) -> dict[str, str]:
    rel = file.relative_to(root)
    return {
        "path": rel.as_posix(),
        "title": meta.get("title") or file.stem.replace("-", " ").title(),
        "area": rel.parent.as_posix() if rel.parent != Path(".") else "",
        "summary": meta.get("summary", ""),
    }


@router.get("")
def list_notes(q: str = "") -> list[dict[str, str]]:
    """All notes, or with `q` only those whose title or text contains it (plus a snippet)."""
    root = settings.study_dir
    q = q.strip().lower()
    notes = []
    for file in sorted(root.rglob("*.md")):
        if file.parent == root and file.name.lower() == "readme.md":
            continue
        meta, body = _parse(file.read_text(encoding="utf-8"))
        note = _note(root, file, meta)
        if q:
            if q in body.lower():
                note["snippet"] = _snippet(body, q)
            elif q not in note["title"].lower():
                continue
        notes.append(note)
    if q:  # title matches first
        notes.sort(key=lambda n: q not in n["title"].lower())
    return notes


@router.get("/{path:path}", response_class=PlainTextResponse)
def read_note(path: str) -> str:
    """The note's Markdown, without front matter."""
    root = settings.study_dir.resolve()
    file = (root / path).resolve()
    if not file.is_relative_to(root) or file.suffix != ".md" or not file.is_file():
        raise HTTPException(404, "Note not found")
    return _parse(file.read_text(encoding="utf-8"))[1]
