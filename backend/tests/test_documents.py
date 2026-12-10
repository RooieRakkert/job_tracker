import json

RESUME = {
    "name": "Jane Placeholder",
    "headline": "Senior Example Scientist",
    "contact": {"email": "jane@example.com", "location": "Exampletown"},
    "summary": ["Fake summary paragraph."],
    "experience": [
        {"role": "Scientist", "company": "Acme Corp", "start": "2020", "bullets": ["Did things."]}
    ],
    "education": [
        {"degree": "MSc Examples", "school": "Example University", "start": "2014", "end": "2016"}
    ],
    "skills": ["Testing"],
    "technical_skills": [{"name": "Languages", "items": ["Python"]}],
    "languages": [{"name": "English", "level": "fluent"}],
}


def test_resume_content_is_validated(client):
    ok = client.post("/api/resumes", json={"name": "Base", "content": json.dumps(RESUME)})
    assert ok.status_code == 201
    assert client.post("/api/resumes", json={"name": "Draft"}).status_code == 201  # blank

    def create(content: str) -> int:
        return client.post("/api/resumes", json={"name": "X", "content": content}).status_code

    assert create(json.dumps({**RESUME, "experiance": []})) == 422  # typos are rejected
    assert create("not json") == 422

    rid = ok.json()["id"]
    assert client.patch(f"/api/resumes/{rid}", json={"content": "{}"}).status_code == 422
    assert client.patch(f"/api/resumes/{rid}", json={"notes": "fine"}).status_code == 200


def test_duplicate_resume_for_job(client):
    job = client.post("/api/jobs", json={"company": "Acme Corp", "title": "Scientist"}).json()
    base = client.post(
        "/api/resumes",
        json={"name": "Base", "role_type": "Data Science", "content": json.dumps(RESUME)},
    ).json()

    copy = client.post(
        f"/api/resumes/{base['id']}/duplicate", json={"name": "Acme", "job_id": job["id"]}
    )
    assert copy.status_code == 201
    copy = copy.json()
    assert copy["id"] != base["id"]
    assert (copy["name"], copy["job_id"], copy["role_type"]) == ("Acme", job["id"], "Data Science")
    assert copy["content"] == base["content"]

    plain = client.post(f"/api/resumes/{base['id']}/duplicate").json()
    assert plain["name"] == "Base (copy)"
    assert client.post("/api/resumes/999999/duplicate").status_code == 404


def test_resume_schema(client):
    schema = client.get("/api/resumes/schema").json()
    assert "experience" in schema["properties"]


def test_profile_photo(client):
    from job_tracker.config import settings

    assert client.get("/api/profile/photo").status_code == 404
    folder = settings.data_dir / "profile"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "photo.png").write_bytes(b"\x89PNG fake")
    try:
        response = client.get("/api/profile/photo")
        assert response.status_code == 200
        assert response.headers["content-type"] == "image/png"
    finally:
        (folder / "photo.png").unlink()
