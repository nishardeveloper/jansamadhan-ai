def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def test_create_grievance_minimal(client, citizen_token):
    r = client.post(
        "/api/grievances",
        headers=auth_header(citizen_token),
        data={"title": "Garbage pile near park", "description": "Garbage has not been collected for 6 days near the park."},
    )
    assert r.status_code == 201
    body = r.json()
    assert body["complaint_id"].startswith("JS-")
    assert body["status"] == "submitted"
    assert body["category"] == "garbage"  # AI categorization should catch this from keywords
    assert body["category_source"] in ("rule_based", "ml_model", "llm")
    assert len(body["history"]) == 1
    assert body["history"][0]["new_status"] == "submitted"


def test_create_grievance_requires_auth(client):
    r = client.post("/api/grievances", data={"title": "No auth test", "description": "Should fail without a token."})
    assert r.status_code == 401


def test_create_grievance_with_location_requires_consent(client, citizen_token):
    r = client.post(
        "/api/grievances",
        headers=auth_header(citizen_token),
        data={
            "title": "Pothole on main road", "description": "Large pothole causing damage to vehicles daily.",
            "latitude": "28.58", "longitude": "77.33", "consent_location": "false",
        },
    )
    assert r.status_code == 422


def test_create_grievance_with_location_and_consent_succeeds(client, citizen_token):
    r = client.post(
        "/api/grievances",
        headers=auth_header(citizen_token),
        data={
            "title": "Pothole on main road", "description": "Large pothole causing damage to vehicles daily.",
            "latitude": "28.58", "longitude": "77.33", "consent_location": "true",
        },
    )
    assert r.status_code == 201
    assert r.json()["latitude"] == 28.58


def test_list_mine_filters_by_status(client, citizen_token):
    client.post("/api/grievances", headers=auth_header(citizen_token),
                data={"title": "Water supply issue", "description": "No water supply in our locality for many days."})
    r = client.get("/api/grievances/mine?status=submitted", headers=auth_header(citizen_token))
    assert r.status_code == 200
    body = r.json()
    assert body["total"] >= 1
    assert all(item["status"] == "submitted" for item in body["items"])


def test_cannot_view_another_citizens_grievance(client, citizen_token):
    created = client.post(
        "/api/grievances", headers=auth_header(citizen_token),
        data={"title": "Private complaint", "description": "This belongs to citizen one only, should be private."},
    ).json()

    client.post("/api/auth/register", json={"full_name": "Other Citizen", "email": "other@test.example.com", "password": "StrongPass1!"})
    other_login = client.post("/api/auth/login", json={"email": "other@test.example.com", "password": "StrongPass1!"})
    other_token = other_login.json()["access_token"]

    r = client.get(f"/api/grievances/{created['id']}", headers=auth_header(other_token))
    assert r.status_code == 403


def test_duplicate_detection_flags_similar_complaint(client, citizen_token):
    data = {"title": "Streetlight broken near Gandhi Chowk", "description": "The streetlight near Gandhi Chowk has not worked for 10 nights, very unsafe at night."}
    first = client.post("/api/grievances", headers=auth_header(citizen_token), data=data).json()
    assert first["duplicate_candidates"] == []  # nothing to compare against yet

    second = client.post("/api/grievances", headers=auth_header(citizen_token), data={
        "title": "Streetlight not working Gandhi Chowk",
        "description": "Streetlight near Gandhi Chowk has not worked for 10 nights, unsafe at night.",
    }).json()
    assert len(second["duplicate_candidates"]) >= 1
    assert second["duplicate_candidates"][0]["complaint_id"] == first["complaint_id"]


def test_feedback_requires_resolved_status(client, citizen_token):
    created = client.post(
        "/api/grievances", headers=auth_header(citizen_token),
        data={"title": "Drain blocked", "description": "Drain near housing society is blocked and overflowing badly."},
    ).json()
    r = client.post(f"/api/grievances/{created['id']}/feedback", headers=auth_header(citizen_token), json={"rating": 5})
    assert r.status_code == 422  # still 'submitted', not resolved


def test_invalid_rating_rejected(client, citizen_token):
    created = client.post(
        "/api/grievances", headers=auth_header(citizen_token),
        data={"title": "Drain blocked again", "description": "Drain near housing society is blocked and overflowing badly."},
    ).json()
    r = client.post(f"/api/grievances/{created['id']}/feedback", headers=auth_header(citizen_token), json={"rating": 9})
    assert r.status_code == 422
