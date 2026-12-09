def test_health(client):
    assert client.get("/api/health").json()["ok"] is True


def test_job_lifecycle(client):
    job = client.post(
        "/api/jobs",
        json={"company": "Booking.com", "title": "Senior ML Engineer", "tech_stack": ["Python"]},
    ).json()
    assert job["location"] == "Amsterdam, Netherlands"

    # Saving a job creates an application in status Saved.
    [application] = client.get("/api/applications", params={"job_id": job["id"]}).json()
    assert application["status"] == "Saved"

    # Status changes are recorded in the history.
    app_id = application["id"]
    client.patch(f"/api/applications/{app_id}", json={"status": "Applied"})
    client.patch(f"/api/applications/{app_id}", json={"notes": "referral"})
    history = client.get(f"/api/applications/{app_id}/history").json()
    assert [e["status"] for e in history] == ["Saved", "Applied"]

    # Interviews can be added at any point, also without a date yet.
    interview = client.post(
        "/api/interviews", json={"application_id": app_id, "stage": "Recruiter screen"}
    )
    assert interview.status_code == 201

    # Deleting the job cascades.
    assert client.delete(f"/api/jobs/{job['id']}").status_code == 204
    assert client.get("/api/applications", params={"job_id": job["id"]}).json() == []
    assert client.get("/api/interviews", params={"application_id": app_id}).json() == []


def test_study_notes_cannot_escape_folder(client):
    # %2F keeps the client from normalizing the path; the server must still refuse it.
    assert client.get("/api/study/..%2F..%2FCLAUDE.md").status_code == 404
    assert client.get("/api/does-not-exist").status_code == 404
