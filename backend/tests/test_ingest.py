import html
import json

import httpx2
import pytest

from job_tracker import listing

POSTING = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    "title": "Senior Machine Learning Engineer",
    "hiringOrganization": {"@type": "Organization", "name": "Adyen"},
    "jobLocation": {
        "@type": "Place",
        "address": {"addressLocality": "Amsterdam", "addressCountry": "Netherlands"},
    },
    # Escaped HTML, as many job sites embed it.
    "description": html.escape(
        "<p>Build <b>ranking</b> models.</p><ul><li>Python</li><li>SQL</li></ul>"
    ),
    "baseSalary": {
        "@type": "MonetaryAmount",
        "currency": "EUR",
        "value": {
            "@type": "QuantitativeValue",
            "minValue": 7000,
            "maxValue": 9000,
            "unitText": "MONTH",
        },
    },
    "datePosted": "2026-12-01",
}
BODY = "<p>" + "We are hiring an engineer to work on interesting problems. " * 10 + "</p>"


def page(head: str = "", body: str = BODY) -> str:
    head += "<script>var x = 1;</script>"
    return f"<html><head>{head}</head><body><nav>Menu</nav>{body}</body></html>"


@pytest.fixture
def serve(monkeypatch):
    """Answer every outgoing fetch with the given response instead of the network."""

    def set_response(html: str, status: int = 200, final_url: str | None = None):
        def fake_get(url, **_kwargs):
            request = httpx2.Request("GET", final_url or url)
            return httpx2.Response(
                status, text=html, headers={"content-type": "text/html"}, request=request
            )

        monkeypatch.setattr(listing.httpx2, "get", fake_get)

    return set_response


def test_url_with_json_ld_prefills_job(client, serve):
    ld = f'<script type="application/ld+json">{json.dumps({"@graph": [POSTING]})}</script>'
    serve(page(head=f"<title>Ignored</title>{ld}"))
    res = client.post("/api/jobs/ingest", json={"url": "https://careers.adyen.com/job/1#apply"})
    assert res.status_code == 201
    job = res.json()
    assert job["title"] == "Senior Machine Learning Engineer"
    assert job["company"] == "Adyen"
    assert job["location"] == "Amsterdam, Netherlands"
    assert job["url"] == "https://careers.adyen.com/job/1"
    assert job["description"] == "Build ranking models.\n\n- Python\n- SQL"
    assert (job["pay_min"], job["pay_max"], job["pay_currency"], job["pay_source"]) == (
        84000,
        108000,
        "EUR",
        "listing",
    )

    # Created through the normal path: an application in status Saved.
    [application] = client.get("/api/applications", params={"job_id": job["id"]}).json()
    assert application["status"] == "Saved"

    [info] = client.get(f"/api/jobs/{job['id']}/snapshots").json()
    assert info["source"] == "url" and info["has_html"] is True and "html" not in info
    snapshot = client.get(f"/api/snapshots/{info['id']}").json()
    assert "We are hiring" in snapshot["text"]
    assert "var x" not in snapshot["text"] and "Menu" not in snapshot["text"]


def test_og_title_and_domain_fallbacks(client, serve):
    serve(page(head='<meta property="og:title" content="Data Scientist &amp; Analyst">'))
    job = client.post("/api/jobs/ingest", json={"url": "https://www.example.org/jobs/2"}).json()
    assert job["title"] == "Data Scientist & Analyst"
    assert job["company"] == "example.org"
    assert job["description"] is None


def test_login_wall_is_rejected(client, serve):
    serve(page(), final_url="https://www.linkedin.com/authwall?trk=x")
    res = client.post("/api/jobs/ingest", json={"url": "https://www.linkedin.com/jobs/view/3"})
    assert res.status_code == 422
    assert "Paste the listing text" in res.json()["detail"]


def test_empty_page_is_rejected(client, serve):
    serve(page(body="<div id='root'></div>"))
    res = client.post("/api/jobs/ingest", json={"url": "https://jobs.example.com/4"})
    assert res.status_code == 422


def test_fetch_error_is_rejected(client, monkeypatch):
    def fail(url, **_kwargs):
        raise httpx2.ConnectError("boom")

    monkeypatch.setattr(listing.httpx2, "get", fail)
    res = client.post("/api/jobs/ingest", json={"url": "https://down.example.com/5"})
    assert res.status_code == 422


def test_paste_text(client):
    res = client.post(
        "/api/jobs/ingest",
        json={"url": "https://www.linkedin.com/jobs/view/6", "text": "  Staff Data Scientist\n..."},
    )
    assert res.status_code == 201
    job = res.json()
    assert (job["title"], job["company"]) == ("Untitled listing", "linkedin.com")
    [info] = client.get(f"/api/jobs/{job['id']}/snapshots").json()
    assert info["source"] == "paste" and info["has_html"] is False
    assert client.get(f"/api/snapshots/{info['id']}").json()["text"].startswith("Staff Data")

    # Shows up for Claude Code to parse, with its text.
    unparsed = {u["job"]["id"]: u for u in client.get("/api/jobs/unparsed").json()}
    assert unparsed[job["id"]]["text"].startswith("Staff Data")
    client.patch(
        f"/api/jobs/{job['id']}", json={"role_type": "Data Science", "description": "Parsed"}
    )
    assert job["id"] not in {u["job"]["id"] for u in client.get("/api/jobs/unparsed").json()}


def test_saved_html_file_uses_url_from_page(client):
    html = "<!-- saved from url=(0030)https://jobs.example.net/7 -->" + page(
        head="<title>ML Engineer - Example</title>"
    )
    job = client.post("/api/jobs/ingest", json={"html": html}).json()
    assert job["url"] == "https://jobs.example.net/7"
    assert job["title"] == "ML Engineer - Example"
    [info] = client.get(f"/api/jobs/{job['id']}/snapshots").json()
    assert info["source"] == "html_file" and info["has_html"] is True


def test_same_url_adds_snapshot_to_existing_job(client):
    url = "https://jobs.example.com/8"
    first = client.post("/api/jobs/ingest", json={"url": url, "text": "version one"})
    second = client.post("/api/jobs/ingest", json={"url": url, "text": "version two"})
    assert (first.status_code, second.status_code) == (201, 200)
    assert first.json()["id"] == second.json()["id"]
    snapshots = client.get(f"/api/jobs/{first.json()['id']}/snapshots").json()
    assert len(snapshots) == 2
    assert client.get(f"/api/snapshots/{snapshots[0]['id']}").json()["text"] == "version two"


def test_nothing_to_ingest(client):
    assert client.post("/api/jobs/ingest", json={}).status_code == 422
    assert client.post("/api/jobs/ingest", json={"url": "ftp://x"}).status_code == 422
