def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def test_citizen_cannot_access_admin_endpoints(client, citizen_token):
    r = client.get("/api/admin/grievances", headers=auth_header(citizen_token))
    assert r.status_code == 403


def test_admin_can_list_all_grievances(client, citizen_token, admin_token):
    client.post("/api/grievances", headers=auth_header(citizen_token),
                data={"title": "Admin visible complaint", "description": "This should be visible to admins in the full list."})
    r = client.get("/api/admin/grievances", headers=auth_header(admin_token))
    assert r.status_code == 200
    assert r.json()["total"] >= 1


def test_status_transition_rules_enforced(client, citizen_token, admin_token):
    created = client.post("/api/grievances", headers=auth_header(citizen_token),
                           data={"title": "Transition test", "description": "Testing status transition enforcement works correctly."}).json()

    # submitted -> resolved directly should be rejected (must go through assigned/in_progress)
    r = client.patch(f"/api/admin/grievances/{created['id']}/status",
                      headers=auth_header(admin_token), json={"new_status": "resolved"})
    assert r.status_code == 422

    # submitted -> assigned is allowed
    r2 = client.patch(f"/api/admin/grievances/{created['id']}/status",
                       headers=auth_header(admin_token), json={"new_status": "assigned"})
    assert r2.status_code == 200
    assert r2.json()["status"] == "assigned"


def test_full_lifecycle_and_audit_history(client, citizen_token, admin_token):
    created = client.post("/api/grievances", headers=auth_header(citizen_token),
                           data={"title": "Lifecycle test", "description": "Testing the full grievance lifecycle end to end here."}).json()
    gid = created["id"]

    for new_status in ("assigned", "in_progress", "resolved"):
        r = client.patch(f"/api/admin/grievances/{gid}/status", headers=auth_header(admin_token), json={"new_status": new_status})
        assert r.status_code == 200, r.text
        assert r.json()["status"] == new_status

    detail = client.get(f"/api/grievances/{gid}", headers=auth_header(citizen_token)).json()
    history_statuses = [h["new_status"] for h in detail["history"]]
    assert history_statuses == ["submitted", "assigned", "in_progress", "resolved"]

    # citizen can now leave feedback
    fb = client.post(f"/api/grievances/{gid}/feedback", headers=auth_header(citizen_token), json={"rating": 4, "comment": "Fixed well"})
    assert fb.status_code == 201


def test_assign_grievance_to_admin(client, citizen_token, admin_token):
    created = client.post("/api/grievances", headers=auth_header(citizen_token),
                           data={"title": "Assignment test", "description": "Testing that assignment to an admin user works."}).json()
    admins = client.get("/api/admin/admins", headers=auth_header(admin_token)).json()
    assert len(admins) >= 1
    target_admin_id = admins[0]["id"]

    r = client.patch(f"/api/admin/grievances/{created['id']}/assign", headers=auth_header(admin_token),
                      json={"admin_id": target_admin_id})
    assert r.status_code == 200
    assert r.json()["status"] == "assigned"


def test_analytics_summary_requires_admin(client, citizen_token):
    r = client.get("/api/analytics/summary", headers=auth_header(citizen_token))
    assert r.status_code == 403


def test_analytics_summary_reflects_real_data(client, citizen_token, admin_token):
    client.post("/api/grievances", headers=auth_header(citizen_token),
                data={"title": "Analytics test complaint", "description": "This complaint should be counted in analytics totals."})
    r = client.get("/api/analytics/summary", headers=auth_header(admin_token))
    assert r.status_code == 200
    body = r.json()
    assert body["total_grievances"] >= 1
    assert isinstance(body["by_category"], list)
