import os

os.environ["DATABASE_URL"] = "postgresql+psycopg2://jansamadhan:jansamadhan_dev_pw@localhost:5432/jansamadhan_test_db"
os.environ["UPLOAD_DIR"] = "/tmp/jansamadhan_test_uploads"
# The per-IP rate limiter is correct for production (real clients have distinct
# IPs), but every TestClient request shares one synthetic client IP, so the
# default 60/min limit gets exhausted within the test run itself and starts
# returning 429s unrelated to what each test is actually checking. Raised only
# for this test process.
os.environ["RATE_LIMIT_PER_MINUTE"] = "100000"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app

TEST_DB_URL = os.environ["DATABASE_URL"]
engine = create_engine(TEST_DB_URL)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="session", autouse=True)
def _setup_schema():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(autouse=True)
def _clean_tables():
    yield
    with engine.begin() as conn:
        for table in reversed(Base.metadata.sorted_tables):
            if table.name != "spatial_ref_sys":
                conn.execute(table.delete())


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def citizen_token(client):
    client.post("/api/auth/register", json={
        "full_name": "Test Citizen", "email": "citizen@test.example.com", "password": "TestPass123!",
    })
    resp = client.post("/api/auth/login", json={"email": "citizen@test.example.com", "password": "TestPass123!"})
    return resp.json()["access_token"]


@pytest.fixture
def admin_token(client):
    from app.database import Base  # noqa
    db = TestingSessionLocal()
    from app.models import User, UserRole
    from app.security import hash_password
    admin = User(
        full_name="Test Admin", email="admin@test.example.com",
        hashed_password=hash_password("AdminPass123!"), role=UserRole.ADMIN,
    )
    db.add(admin)
    db.commit()
    db.close()
    resp = client.post("/api/auth/login", json={"email": "admin@test.example.com", "password": "AdminPass123!"})
    return resp.json()["access_token"]
