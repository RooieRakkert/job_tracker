"""Read a job listing: fetch a URL, turn HTML into text and prefill what is structured.

There is no LLM here: fields are prefilled only from structured data in the page
(schema.org JobPosting JSON-LD, og:title, <title>). Claude Code parses the rest later
via GET /api/jobs/unparsed, see CLAUDE.md.
"""

import html as htmllib
import json
import re
from html.parser import HTMLParser
from typing import Any
from urllib.parse import urldefrag, urlparse

import httpx2
from fastapi import HTTPException

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
ASK_FOR_COPY = "Paste the listing text or upload the saved HTML page instead."
LOGIN_PATH = re.compile(r"authwall|login|signin|sign-in|checkpoint|/uas/", re.I)
MIN_TEXT = 200  # less readable text than this means a login wall or a JavaScript-only page


# --- HTML to text + metadata, in one pass with the stdlib parser -----------------------

SKIP_TAGS = {"script", "style", "noscript", "template", "svg", "head", "nav", "footer", "iframe"}
BLOCK_TAGS = {
    "p", "div", "br", "hr", "li", "ul", "ol", "dl", "dt", "dd", "tr", "table", "pre",
    "section", "article", "main", "header", "aside", "blockquote",
    "h1", "h2", "h3", "h4", "h5", "h6",
}  # fmt: skip


class Page(HTMLParser):
    def __init__(self, html: str) -> None:
        super().__init__()
        self.parts: list[str] = []
        self.skip = 0
        self.capture: str | None = None  # "title" or "ld" while inside those elements
        self.title = ""
        self.meta: dict[str, str] = {}
        self.canonical: str | None = None
        self.saved_from: str | None = None
        self.ld_json: list[str] = []
        self.feed(html)
        self.close()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        a = {k: v or "" for k, v in attrs}
        if tag == "body":
            self.skip = 0  # recover from a <head> that was never closed
        elif tag == "title":
            self.capture = "title"
        elif tag == "script" and "ld+json" in a.get("type", ""):
            self.capture = "ld"
            self.ld_json.append("")
        elif tag == "meta" and (key := a.get("property") or a.get("name")):
            self.meta.setdefault(key.lower(), a.get("content", "").strip())
        elif tag == "link" and "canonical" in a.get("rel", "").lower():
            self.canonical = a.get("href")
        if tag in SKIP_TAGS:
            self.skip += 1
        elif not self.skip and tag in BLOCK_TAGS:
            self.parts.append("\n- " if tag == "li" else "\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in ("title", "script"):
            self.capture = None
        if tag in SKIP_TAGS:
            self.skip = max(0, self.skip - 1)
        elif not self.skip and tag in BLOCK_TAGS and tag != "li":  # keep list items together
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self.capture == "title":
            self.title += data
        elif self.capture == "ld":
            self.ld_json[-1] += data
        elif not self.skip:
            self.parts.append(data)

    def handle_comment(self, data: str) -> None:
        # Chrome / Edge "Save page as" leave <!-- saved from url=(0042)https://... -->
        if m := re.search(r"saved from url=\(\d+\)(\S+)", data):
            self.saved_from = m.group(1)

    @property
    def text(self) -> str:
        lines = [" ".join(line.split()) for line in "".join(self.parts).splitlines()]
        return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()

    @property
    def url(self) -> str | None:
        for candidate in (self.canonical, self.meta.get("og:url"), self.saved_from):
            if candidate and candidate.startswith(("http://", "https://")):
                return candidate
        return None


def html_to_text(html: str) -> str:
    return Page(html).text


# --- Prefill from structured data ------------------------------------------------------

PER_YEAR = {"YEAR": 1, "MONTH": 12, "WEEK": 52}  # hourly/daily rates are too ambiguous


def find_job_posting(ld_blocks: list[str]) -> dict[str, Any]:
    for raw in ld_blocks:
        try:
            stack = [json.loads(raw, strict=False)]
        except ValueError:
            continue
        while stack:
            item = stack.pop()
            if isinstance(item, list):
                stack.extend(item)
            elif isinstance(item, dict):
                types = item.get("@type")
                if "JobPosting" in (types if isinstance(types, list) else [types]):
                    return item
                stack.extend(v for v in item.values() if isinstance(v, list | dict))
    return {}


def _name(value: Any) -> str | None:
    if isinstance(value, list):
        value = value[0] if value else None
    if isinstance(value, dict):
        value = value.get("name")
    if not value:
        return None
    return htmllib.unescape(str(value)).strip() or None


def _number(value: Any) -> int | None:
    try:
        return round(float(str(value).replace(",", "")))
    except ValueError:
        return None


def _location(posting: dict[str, Any]) -> str | None:
    places = posting.get("jobLocation")
    found = []
    for place in places if isinstance(places, list) else [places]:
        address = place.get("address") if isinstance(place, dict) else None
        if isinstance(address, dict):
            parts = (address.get("addressLocality"), _name(address.get("addressCountry")))
            address = ", ".join(str(p) for p in parts if p)
        if address:
            found.append(str(address))
    if posting.get("jobLocationType") == "TELECOMMUTE":
        found.append("Remote")
    return "; ".join(dict.fromkeys(found)) or None


def _salary(posting: dict[str, Any]) -> dict[str, Any]:
    salary = posting.get("baseSalary")
    if not isinstance(salary, dict):
        return {}
    value = salary.get("value")
    if not isinstance(value, dict):
        value = {"value": value}
    factor = PER_YEAR.get(str(value.get("unitText") or "YEAR").upper())
    low = _number(value.get("minValue", value.get("value")))
    high = _number(value.get("maxValue", value.get("value")))
    if not factor or not (low or high):
        return {}
    fields = {
        "pay_min": low * factor if low else None,
        "pay_max": high * factor if high else None,
        "pay_source": "listing",
    }
    if currency := salary.get("currency") or value.get("currency"):
        fields["pay_currency"] = str(currency)
    return fields


def prefill(page: Page, url: str | None) -> dict[str, Any]:
    """Job fields that can be read reliably without an LLM. Company and title always set."""
    posting = find_job_posting(page.ld_json)
    host = (urlparse(url).hostname or "").removeprefix("www.") if url else ""
    fields: dict[str, Any] = {
        "title": _name(posting.get("title"))
        or page.meta.get("og:title")
        or page.title.strip()
        or "Untitled listing",
        "company": _name(posting.get("hiringOrganization"))
        or page.meta.get("og:site_name")
        or host
        or "Unknown company",
        "url": url,
        **_salary(posting),
    }
    if location := _location(posting):
        fields["location"] = location
    if description := posting.get("description"):
        fields["description"] = html_to_text(htmllib.unescape(str(description))) or None
    return fields


# --- Fetching --------------------------------------------------------------------------


def fetch(url: str) -> str:
    """The page's HTML, or a 422 the UI turns into "paste the text or upload the page"."""
    try:
        response = httpx2.get(
            url,
            headers={"User-Agent": USER_AGENT, "Accept-Language": "en-US,en;q=0.9"},
            follow_redirects=True,
            timeout=15,
        )
    except httpx2.HTTPError as e:
        detail = f"Could not fetch the page ({type(e).__name__}). {ASK_FOR_COPY}"
        raise HTTPException(422, detail) from e
    if response.status_code in (401, 403, 429, 999) or LOGIN_PATH.search(response.url.path):
        raise HTTPException(
            422, f"The site wants a login or blocks automated access. {ASK_FOR_COPY}"
        )
    if response.status_code >= 400:
        raise HTTPException(422, f"The site answered HTTP {response.status_code}. {ASK_FOR_COPY}")
    if "html" not in response.headers.get("content-type", "text/html"):
        raise HTTPException(422, f"That URL is not an HTML page. {ASK_FOR_COPY}")
    return response.text


def clean_url(url: str | None) -> str | None:
    url = urldefrag(url.strip()).url if url else None
    if url and not url.startswith(("http://", "https://")):
        raise HTTPException(422, "The URL must start with http:// or https://")
    return url or None
