# JanSamadhan AI — Civic Grievance Platform (Demo / MVP)

A citizen grievance-reporting platform for Indian civic issues (garbage, potholes,
drainage, water supply, streetlights, electricity, sanitation) with an admin
dashboard, AI-assisted categorization, and area-wise analytics.

> **Scope note, read this first:** this is a genuinely working MVP, built and
> tested end-to-end against a real PostgreSQL+PostGIS database in the
> environment it was built in — not a mockup. It deliberately does **not**
> implement every feature an enterprise civic-tech platform eventually needs
> (see "Known limitations" below). Where something is a fallback, a demo, or
> untested in a given environment, this README says so explicitly rather than
> implying more than was actually verified.

---

## 1. Architecture

```
                       ┌─────────────────────┐
                       │   React + TS + Vite  │   (nginx in Docker / vite dev)
                       │   Tailwind, Leaflet,  │
                       │   Recharts            │
                       └──────────┬───────────┘
                                  │ HTTP (JSON + multipart), one
                                  │ configurable VITE_API_BASE_URL
                                  ▼
                       ┌─────────────────────┐
                       │     FastAPI app      │
                       │  (Pydantic, JWT RBAC)│
                       │  ┌────────────────┐  │
                       │  │ AI module:     │  │
                       │  │ LLM → ML → rule│  │
                       │  │ fallback chain │  │
                       │  └────────────────┘  │
                       └──────────┬───────────┘
                                  │ SQLAlchemy + Alembic
                                  ▼
                       ┌─────────────────────┐
                       │ PostgreSQL + PostGIS │
                       └─────────────────────┘
```

### Folder structure

```
backend/
  app/
    main.py          # FastAPI app, CORS, rate limiting, error handlers
    config.py         # All settings, read from environment variables
    database.py       # SQLAlchemy engine/session
    models.py          # ORM models incl. PostGIS geometry column + sync listener
    schemas.py         # Pydantic request/response schemas
    security.py        # Password hashing, JWT issuance/verification
    deps.py             # get_current_user / require_admin dependencies
    notify.py            # In-app notifications + optional SMTP email
    routers/              # auth, grievances, admin, analytics, notifications, ai, health
    ai/                     # classifier (LLM→ML→rules), duplicate detection, RAG, CV, drafting
    ml/                      # synthetic dataset generator, training + evaluation scripts
  alembic/                   # real migrations (not just create_all)
  tests/                      # pytest suite (33 tests)
  seed.py                      # demo data, clearly flagged is_demo=True
frontend/
  src/
    api/              # single configurable base URL, typed endpoint functions
    components/        # Layout, ProtectedRoute, StatusBadge, LocationMap, UI primitives
    context/             # AuthContext
    pages/                # Landing, Login, Register, CitizenDashboard, SubmitGrievance,
                           # GrievanceDetail, AdminDashboard, AdminAnalytics, Privacy
  src/**/*.test.tsx          # vitest + testing-library tests
docker-compose.yml
DEPLOYMENT.md       # production hosting instructions (frontend/backend/DB, separately)
```

---

## 2. Prerequisites

- **Windows setup (no Docker):** Python 3.12, Node.js 22 LTS, PostgreSQL 16 with
  the PostGIS extension installed, Git.
- **Docker setup (recommended for a one-command bring-up):** Docker Desktop
  for Windows with WSL2 enabled.

---

## 3. Windows setup — WITHOUT Docker (exact commands)

Open **PowerShell**.

### 3.1 Database

Install PostgreSQL 16 and PostGIS (via the [PostgreSQL installer](https://www.postgresql.org/download/windows/),
which offers PostGIS through Stack Builder), then in `psql`:

```sql
CREATE USER jansamadhan WITH PASSWORD 'jansamadhan_dev_pw';
CREATE DATABASE jansamadhan_db OWNER jansamadhan;
\c jansamadhan_db
CREATE EXTENSION postgis;
```

### 3.2 Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# Edit .env: set JWT_SECRET_KEY (generate one below) and confirm DATABASE_URL
python -c "import secrets; print(secrets.token_urlsafe(48))"

# Apply real migrations (not just create_all)
alembic upgrade head

# Train the baseline ML classifier (writes app/ml/model.joblib + evaluation_report.json)
python -m app.ml.generate_synthetic_data
python -m app.ml.train_classifier

# Seed clearly-labeled demo data
python -m app.seed

# Run the API
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend is now at `http://127.0.0.1:8000`. Interactive API docs (Swagger UI):
`http://127.0.0.1:8000/docs`.

### 3.3 Frontend

Open a **second** PowerShell window:

```powershell
cd frontend
copy .env.example .env
# .env already defaults to http://localhost:8000, matching the backend above
npm install
npm run dev
```

Frontend is now at `http://localhost:5173`.

### 3.4 Log in

- Demo citizen: `demo.citizen@jansamadhan.example` / `DemoCitizen#2026`
- Demo admin: `demo.admin@jansamadhan.example` / `DemoAdmin#2026`

---

## 4. Docker setup (all platforms)

```bash
cp .env.example .env
# Edit .env: set JWT_SECRET_KEY (see command above)
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8000` (docs at `/docs`)
- Postgres: `localhost:5432` (credentials in docker-compose.yml, dev-only)

The backend container runs `alembic upgrade head`, then the demo seed script,
then starts the API, on every start (the seed script is idempotent — it
checks for existing demo rows first).

> **Disclosure:** docker-compose.yml and both Dockerfiles were written
> carefully and the docker-compose.yml's YAML was validated for correctness,
> but this project was built in a sandboxed environment **without a Docker
> daemon available**, so `docker compose up` itself could not be executed
> here. Everything under "Windows setup — WITHOUT Docker" above **was**
> executed against a real PostgreSQL+PostGIS instance and real HTTP requests,
> including the exact `alembic upgrade head` / seed / uvicorn sequence the
> Dockerfile's CMD also runs. If `docker compose up` surfaces an issue on
> your machine, please treat it as untested rather than assumed-working —
> it hasn't been exercised end-to-end in this build.

For deploying the frontend, backend, and database **separately** to
production hosting (not just local Docker Compose), see **`DEPLOYMENT.md`**.

### Changing the API URL after build

`VITE_API_BASE_URL` is compiled into the frontend bundle at build time (Vite
env vars are not runtime-configurable). To point a built frontend at a
different backend URL, rebuild with:

```bash
docker compose build --build-arg VITE_API_BASE_URL=https://your-api.example.com frontend
```

---

## 5. Running the tests

### Backend (33 tests)

```powershell
cd backend
.venv\Scripts\activate
# tests use a separate database so they never touch your dev data:
# create it once: CREATE DATABASE jansamadhan_test_db OWNER jansamadhan; (+ CREATE EXTENSION postgis;)
pytest tests/ -v
```

### Frontend (13 tests)

```powershell
cd frontend
npm run test
```

### Frontend production build

```powershell
cd frontend
npm run build
```

---

## 6. API documentation

Full interactive documentation (every endpoint, request/response schemas,
"try it out") is auto-generated by FastAPI at **`/docs`** (Swagger UI) and
**`/redoc`** once the backend is running.

### Example requests

```bash
# Register
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"full_name":"Asha Verma","email":"asha@example.com","password":"StrongPass1!"}'

# Login
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"asha@example.com","password":"StrongPass1!"}'

# Submit a grievance (multipart; image optional)
curl -X POST http://localhost:8000/api/grievances \
  -H "Authorization: Bearer <access_token>" \
  -F "title=Pothole on main road" \
  -F "description=Large pothole causing damage to vehicles daily." \
  -F "latitude=28.58" -F "longitude=77.33" -F "consent_location=true"

# Nearby complaints (real PostGIS spatial query)
curl "http://localhost:8000/api/grievances/nearby?lat=28.58&lng=77.33&radius_m=1000" \
  -H "Authorization: Bearer <access_token>"
```

---

## 7. AI / ML — what's real, what's a fallback

| Feature | How it actually works |
|---|---|
| Categorization | Tries an LLM (only if `LLM_API_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL_NAME` are set) → falls back to a **trained** TF-IDF + Logistic Regression model (`app/ml/model.joblib`, real evaluation in `app/ml/evaluation_report.json`) → falls back to keyword rules. Every response names which tier produced it and a confidence score. |
| Complaint drafting | LLM if configured, else a deterministic bilingual (EN/HI) template. Never fabricates that a complaint was forwarded anywhere. |
| Hindi/English detection | Deterministic Unicode-script heuristic — no network call, works fully offline. |
| Duplicate detection | TF-IDF cosine similarity + (when both reports have coordinates) real haversine distance. **Only ever suggests** candidates — a human always confirms before anything is marked a duplicate. |
| RAG ("ask a question") | Retrieval over a small, clearly-labeled example knowledge base (`app/ai/knowledge_base.json`) — explicitly disclaimed as demo content, not a live government feed. If no match is found, it says so rather than inventing an answer. |
| Computer vision | **Honest fallback by default.** With no `CV_API_BASE_URL`/`CV_API_KEY` configured, uploaded images are stored but the response explicitly says automated visual analysis was not performed — it never pretends to have analyzed an image it didn't. |

ML baseline accuracy (from `app/ml/evaluation_report.json`, generated by
actually running the training script against the synthetic demo dataset):
**100% accuracy / macro-F1 on the held-out split.** This number is real but
should be read with the caveat already written into that same report: the
templated synthetic data is easily separable by keyword, so this is not
representative of how the model will perform on messy, real-world citizen
phrasing. Retraining on real (anonymized) complaint text before relying on
this in production is strongly recommended.

---

## 8. Security checklist

- [x] Passwords hashed with bcrypt (via passlib); plaintext never stored.
- [x] JWT access + refresh tokens; refresh tokens are server-side revocable
      (a revoked/rotated refresh token is rejected, verified by test).
- [x] Role-based authorization enforced **on the backend** (`require_admin`
      dependency), not just hidden in the UI — verified by test that a
      citizen token gets 403 on every `/api/admin/*` route.
- [x] CORS restricted to an explicit allow-list (`CORS_ORIGINS`), verified
      live: an unlisted origin's preflight is rejected (400).
- [x] File upload validation: content-type allow-list and size cap enforced
      server-side, verified live with a real oversized/wrong-type upload.
- [x] Structured logging; unhandled exceptions return a generic message
      (never a stack trace) to the client.
- [x] Per-IP rate limiting (in-memory; see limitation below).
- [x] All secrets via environment variables; `.env.example` files contain
      placeholders only; real `.env` files are git-ignored.
- [x] SQL access exclusively through SQLAlchemy's parameterized ORM layer
      (no raw string-interpolated SQL anywhere in the codebase).
- [ ] **Known gap:** JWT access/refresh tokens are stored in the browser's
      `localStorage` (see `frontend/src/api/client.ts`), which is readable by
      any script on the page and therefore vulnerable to token theft via a
      successful XSS attack. A production hardening pass should move to
      httpOnly, Secure, SameSite cookies issued by the backend.
- [ ] **Known gap:** the rate limiter is in-memory and per-process. It is
      fine for a single backend instance; a multi-instance production
      deployment needs a shared store (e.g. Redis) instead, or the limiting
      moved to a reverse proxy / API gateway.
- [ ] **Known gap:** password-reset tokens are kept in an in-memory Python
      dict (`app/routers/auth.py`), so they don't survive a backend restart
      and don't work across multiple backend instances. Fine for this demo;
      move to a database table (with expiry) for production.

---

## 9. Known limitations (disclosed, not hidden)

- **Docker Compose was not executed in the environment this was built in**
  (no Docker daemon available there) — see the disclosure in section 4.
- **datetime.utcnow() deprecation:** the codebase uses Python's
  `datetime.utcnow()` throughout, which works correctly today but is
  deprecated as of Python 3.12 in favor of timezone-aware datetimes. Flagged
  here rather than silently patched, because a blanket find-and-replace to
  `datetime.now(timezone.utc)` risks subtly breaking naive/aware datetime
  comparisons elsewhere (e.g. the resolution-time analytics math) without a
  dedicated pass to re-verify every comparison — left as a tracked follow-up.
- **No automated CI pipeline** is included (e.g. a GitHub Actions workflow
  running `pytest`/`npm test` on every push) — the test suites exist and
  pass locally/in this sandbox, but nothing currently runs them automatically
  on every commit.
- **Computer vision is a safe no-op by default** (see section 7) — wiring a
  real provider will require adapting `app/ai/cv.py`'s request/response shape
  to whatever provider you choose; the interface is deliberately generic.
- **Single-region map default:** the location picker centers on Noida by
  default (the geography is fully configurable per complaint — any
  lat/lng in the world can be picked — but there's no India-wide
  administrative-boundary dataset wired in to auto-fill "area/ward" from a
  pinned point; the citizen types the area name manually).
- **Email is optional and unverified in this environment:** SMTP sending
  code exists and has sane timeouts/fallback, but was not tested against
  a real SMTP server here (no outbound SMTP access in this sandbox). It
  defaults to in-app-notification-only, which **was** tested.

---

## 10. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| `psycopg2` fails to install on Windows | Install the PostgreSQL C client libraries first, or use `pip install psycopg2-binary` (already what `requirements.txt` specifies). |
| `CREATE EXTENSION postgis` fails | PostGIS wasn't installed alongside PostgreSQL — re-run the PostgreSQL installer's Stack Builder and add the PostGIS component. |
| Alembic error `relation "spatial_ref_sys" ... ` | You're on a fresh DB without the postgis extension enabled yet — run `CREATE EXTENSION postgis;` before `alembic upgrade head`. |
| Frontend shows CORS errors in the browser console | Make sure `CORS_ORIGINS` in the backend `.env` includes the exact origin (scheme+host+port) the frontend is served from. |
| Leaflet map shows a grey box / broken marker icons | Usually a sign `leaflet/dist/leaflet.css` isn't loaded — already imported in `src/components/LocationMap.tsx`; if you copy that component elsewhere, keep that import. |
| 429 "Too many requests" during rapid manual testing | The per-IP rate limiter (60 req/min by default) — raise `RATE_LIMIT_PER_MINUTE` in `.env` for local testing. |
| `/grievances/nearby` returns `501` | You're running against SQLite or a non-Postgres database — this endpoint requires PostgreSQL + PostGIS (see section 1). |

---

## 11. Demo vs. real data

Every account and grievance created by `app/seed.py` has `is_demo=True`
(users) and is attributed to those demo users (grievances), so it's always
distinguishable from real citizen signups. The analytics summary endpoint
exposes `is_demo_data_included` so an admin UI can flag this explicitly
(the Analytics page in this frontend does).
