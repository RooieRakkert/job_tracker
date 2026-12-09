def _job_with_application(client):
    job = client.post("/api/jobs", json={"company": "HistCo", "title": "DS"}).json()
    [application] = client.get("/api/applications", params={"job_id": job["id"]}).json()
    return job, application


def test_history_is_editable_and_drives_status_and_applied_date(client):
    _, app = _job_with_application(client)
    app_id = app["id"]

    client.post(
        f"/api/applications/{app_id}/history",
        json={"status": "Applied", "changed_at": "2026-12-03T12:00:00+01:00"},
    )
    client.post(
        f"/api/applications/{app_id}/history",
        json={"status": "Recruiter screen", "changed_at": "2026-12-07T12:00:00+01:00"},
    )
    current = client.get(f"/api/applications/{app_id}").json()
    assert current["status"] == "Recruiter screen"
    assert current["applied_on"] == "2026-12-03"

    # Moving the Applied event moves the applied date.
    events = client.get(f"/api/applications/{app_id}/history").json()
    applied = next(e for e in events if e["status"] == "Applied")
    client.patch(
        f"/api/status-events/{applied['id']}", json={"changed_at": "2026-12-05T12:00:00+01:00"}
    )
    assert client.get(f"/api/applications/{app_id}").json()["applied_on"] == "2026-12-05"

    # Deleting the newest event rolls the status back.
    latest = client.get(f"/api/applications/{app_id}/history").json()[-1]
    assert latest["status"] == "Recruiter screen"
    assert client.delete(f"/api/status-events/{latest['id']}").status_code == 204
    assert client.get(f"/api/applications/{app_id}").json()["status"] == "Applied"


def test_cannot_delete_last_history_event(client):
    _, app = _job_with_application(client)
    [only] = client.get(f"/api/applications/{app['id']}/history").json()
    assert client.delete(f"/api/status-events/{only['id']}").status_code == 409
