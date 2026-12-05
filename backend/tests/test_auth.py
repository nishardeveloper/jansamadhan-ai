def test_register_and_login(client):
    r = client.post("/api/auth/register", json={
        "full_name": "Asha Verma", "email": "asha@test.example.com", "password": "StrongPass1!",
    })
    assert r.status_code == 201
    assert r.json()["email"] == "asha@test.example.com"

    r2 = client.post("/api/auth/login", json={"email": "asha@test.example.com", "password": "StrongPass1!"})
    assert r2.status_code == 200
    body = r2.json()
    assert "access_token" in body and "refresh_token" in body


def test_duplicate_registration_rejected(client):
    payload = {"full_name": "Dup User", "email": "dup@test.example.com", "password": "StrongPass1!"}
    r1 = client.post("/api/auth/register", json=payload)
    assert r1.status_code == 201
    r2 = client.post("/api/auth/register", json=payload)
    assert r2.status_code == 409


def test_login_wrong_password_rejected(client):
    client.post("/api/auth/register", json={
        "full_name": "Bad Pw", "email": "badpw@test.example.com", "password": "StrongPass1!",
    })
    r = client.post("/api/auth/login", json={"email": "badpw@test.example.com", "password": "WrongPassword!"})
    assert r.status_code == 401


def test_me_requires_token(client):
    r = client.get("/api/auth/me")
    assert r.status_code == 401


def test_me_with_valid_token(client, citizen_token):
    r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {citizen_token}"})
    assert r.status_code == 200
    assert r.json()["email"] == "citizen@test.example.com"


def test_refresh_token_rotates(client):
    client.post("/api/auth/register", json={
        "full_name": "Refresh User", "email": "refresh@test.example.com", "password": "StrongPass1!",
    })
    login = client.post("/api/auth/login", json={"email": "refresh@test.example.com", "password": "StrongPass1!"})
    refresh_token = login.json()["refresh_token"]

    r = client.post("/api/auth/refresh", json={"refresh_token": refresh_token})
    assert r.status_code == 200
    new_tokens = r.json()
    assert new_tokens["access_token"] != login.json()["access_token"]

    # the OLD refresh token must now be revoked (rotation)
    r2 = client.post("/api/auth/refresh", json={"refresh_token": refresh_token})
    assert r2.status_code == 401


def test_logout_revokes_refresh_token(client):
    client.post("/api/auth/register", json={
        "full_name": "Logout User", "email": "logout@test.example.com", "password": "StrongPass1!",
    })
    login = client.post("/api/auth/login", json={"email": "logout@test.example.com", "password": "StrongPass1!"})
    refresh_token = login.json()["refresh_token"]

    r = client.post("/api/auth/logout", json={"refresh_token": refresh_token})
    assert r.status_code == 204

    r2 = client.post("/api/auth/refresh", json={"refresh_token": refresh_token})
    assert r2.status_code == 401


def test_password_reset_flow(client):
    client.post("/api/auth/register", json={
        "full_name": "Reset User", "email": "reset@test.example.com", "password": "OldPass123!",
    })
    r1 = client.post("/api/auth/password-reset/request", json={"email": "reset@test.example.com"})
    assert r1.status_code == 202
    token = r1.json()["demo_reset_token"]

    r2 = client.post("/api/auth/password-reset/confirm", json={"reset_token": token, "new_password": "NewPass456!"})
    assert r2.status_code == 200

    # old password should no longer work, new one should
    old_login = client.post("/api/auth/login", json={"email": "reset@test.example.com", "password": "OldPass123!"})
    assert old_login.status_code == 401
    new_login = client.post("/api/auth/login", json={"email": "reset@test.example.com", "password": "NewPass456!"})
    assert new_login.status_code == 200


def test_password_reset_unknown_email_does_not_leak(client):
    r = client.post("/api/auth/password-reset/request", json={"email": "doesnotexist@test.example.com"})
    assert r.status_code == 202
    assert "demo_reset_token" not in r.json()
