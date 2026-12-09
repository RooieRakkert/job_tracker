import pytest

from job_tracker.config import settings


@pytest.fixture
def study_dir(tmp_path, monkeypatch):
    (tmp_path / "ml").mkdir()
    (tmp_path / "README.md").write_text("# Conventions", encoding="utf-8")
    (tmp_path / "ml" / "time-series.md").write_text("# TS\n\nUse ARIMA or ETS.", encoding="utf-8")
    (tmp_path / "ml" / "adam.md").write_text(
        "---\ntitle: Optimizers\nsummary: GD, Adam\n---\n# Opt\n\nAdam uses moments.",
        encoding="utf-8",
    )
    monkeypatch.setattr(settings, "study_dir", tmp_path)
    return tmp_path


def test_list_uses_area_and_front_matter(client, study_dir):
    notes = client.get("/api/study").json()
    assert notes == [
        {"path": "ml/adam.md", "title": "Optimizers", "area": "ml", "summary": "GD, Adam"},
        {"path": "ml/time-series.md", "title": "Time Series", "area": "ml", "summary": ""},
    ]


def test_search_matches_title_and_text(client, study_dir):
    hits = client.get("/api/study", params={"q": "arima"}).json()
    assert [h["path"] for h in hits] == ["ml/time-series.md"]
    assert "ARIMA" in hits[0]["snippet"]
    assert [h["path"] for h in client.get("/api/study", params={"q": "optim"}).json()] == [
        "ml/adam.md"
    ]


def test_read_strips_front_matter(client, study_dir):
    assert client.get("/api/study/ml/adam.md").text.startswith("# Opt")


def test_study_notes_cannot_escape_folder(client, study_dir):
    (study_dir.parent / "secret.md").write_text("secret", encoding="utf-8")
    # Encoded dots: the HTTP client would otherwise normalise "../" away before sending.
    assert client.get("/api/study/%2E%2E/secret.md").status_code == 404
    assert client.get("/api/study/ml/missing.md").status_code == 404
