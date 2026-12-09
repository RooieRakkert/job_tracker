def test_overview(client):
    job = client.post("/api/jobs", json={"company": "Adyen", "title": "Staff DS"}).json()
    [application] = client.get("/api/applications", params={"job_id": job["id"]}).json()
    app_id = application["id"]
    client.patch(f"/api/applications/{app_id}", json={"status": "Applied"})
    client.post(
        "/api/interviews",
        json={"application_id": app_id, "stage": "Onsite", "scheduled_at": "2030-01-02T10:00:00Z"},
    )
    client.post("/api/interviews", json={"application_id": app_id, "stage": "Screen"})
    client.post(
        "/api/tasks", json={"application_id": app_id, "title": "Prep", "due_on": "2030-01-01"}
    )

    [item] = [i for i in client.get("/api/overview").json() if i["job"]["id"] == job["id"]]
    assert item["application"]["status"] == "Applied"
    assert [e["status"] for e in item["history"]] == ["Saved", "Applied"]
    assert [i["stage"] for i in item["interviews"]] == ["Screen", "Onsite"]
    assert item["tasks"][0]["title"] == "Prep"
