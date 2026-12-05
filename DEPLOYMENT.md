# Production deployment guide

> **Disclosure up front:** everything in this file is a set of instructions,
> not a verified deployment. This project was built in a sandboxed
> environment with no cloud provider credentials and no outbound access to
> most cloud consoles/APIs, so none of the steps below were actually run
> against a live Render/Vercel/Supabase/AWS account. What *was* verified is
> everything in the main README (the app running correctly against a real
> PostgreSQL+PostGIS instance, all tests passing, and the Docker image
> definitions being syntactically sound and manually run outside Docker —
> see README section 4's disclosure for the Docker-daemon exception). Treat
> every command below as a starting point to adapt, and verify each step
> against the provider's current dashboard/CLI — hosting platforms change
> their exact flows often enough that pasted instructions can drift out of
> date.

The three pieces deploy independently: a managed PostgreSQL+PostGIS
database, the FastAPI backend (as a container), and the static frontend
build. This split is deliberate — it matches `docker-compose.yml`'s three
services and lets you scale or replace any one piece without touching the
others.

---

## 1. PostgreSQL + PostGIS hosting

The database **must** support the PostGIS extension (see README section 1 —
`location_geom` is a real PostGIS geometry column, not decorative). Options
known to support `CREATE EXTENSION postgis`:

- **Supabase** (managed Postgres, PostGIS pre-available): create a project,
  then in the SQL editor run `CREATE EXTENSION IF NOT EXISTS postgis;`.
  Copy the connection string from Project Settings → Database.
- **AWS RDS for PostgreSQL**: PostGIS is supported as of RDS Postgres 16;
  enable it via the parameter group or by running the same `CREATE
  EXTENSION` statement once connected.
- **Google Cloud SQL for PostgreSQL**: supports PostGIS via `CREATE
  EXTENSION postgis;` after enabling it in the instance's flags.
- **Self-hosted**: run just the `db` service from `docker-compose.yml` on
  your own VM (`docker compose up db`), using the `postgis/postgis` image
  this project already pins.

Whichever you choose, after creating the database:

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
```

Then set the backend's `DATABASE_URL` to that instance's connection string
(format: `postgresql+psycopg2://<user>:<password>@<host>:<port>/<db>`), and
run `alembic upgrade head` once against it (see README section 3.2 — the
same command, just pointed at the remote `DATABASE_URL`).

---

## 2. Backend hosting (FastAPI, containerized)

The backend already has a working `Dockerfile` (see `backend/Dockerfile`).
Any container-hosting platform that builds from a Dockerfile will work:

### Render / Railway / Fly.io (generic steps)
1. Create a new "web service" from this repository, pointed at
   `backend/Dockerfile` as the build context.
2. Set these environment variables in the platform's dashboard (never in
   the repo): `DATABASE_URL` (from step 1), `JWT_SECRET_KEY` (generate with
   `python3 -c "import secrets; print(secrets.token_urlsafe(48))"`),
   `CORS_ORIGINS` (the frontend's real URL, once you know it — see step 3),
   and optionally `LLM_API_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL_NAME`,
   `CV_API_BASE_URL`/`CV_API_KEY`, `SMTP_*`.
3. Expose port `8000` (already `EXPOSE`d in the Dockerfile) and point the
   platform's health check at `GET /health`.
4. **Persistent uploads:** the container's `app/uploads` directory is where
   complaint photos are written. On most PaaS platforms, container
   filesystems are ephemeral (wiped on redeploy) — attach a persistent
   volume at `/app/app/uploads`, or (recommended for real production) swap
   `app/routers/grievances.py`'s `_save_upload` for an object-storage
   upload (S3-compatible) instead of local disk. This is **not implemented
   in this codebase** — flagged here as a concrete next step rather than
   silently left for you to discover later.

---

## 3. Frontend hosting (static build)

The frontend builds to plain static files (`frontend/dist/` after `npm run
build`) — any static host works:

### Vercel / Netlify / Cloudflare Pages (generic steps)
1. Build command: `npm run build`. Output directory: `dist`.
2. Set the build-time environment variable `VITE_API_BASE_URL` to your
   deployed backend's public URL (from step 2) — **this must be set before
   building**, since Vite inlines it at build time (see README section
   4, "Changing the API URL after build").
3. Configure a SPA fallback (all platforms above support this natively, or
   via a `_redirects`/`vercel.json` rewrite of `/* -> /index.html`) so
   client-side routes like `/grievances/<id>` don't 404 on a hard refresh —
   `frontend/nginx.conf` shows the equivalent rule for a self-hosted nginx
   deployment.
4. Once deployed, go back to step 2 and update the backend's `CORS_ORIGINS`
   to include this frontend's real URL (the backend will reject requests
   from an unrecognized origin otherwise — this was verified live in this
   build; see README section 8).

---

## 4. Order of operations (first deploy)

1. Stand up the database, enable PostGIS, note the connection string.
2. Deploy the backend with that `DATABASE_URL` and a real `JWT_SECRET_KEY`;
   run `alembic upgrade head` against it once (many PaaS platforms let you
   run a one-off command in the deployed container's shell for this).
3. Deploy the frontend with `VITE_API_BASE_URL` pointed at the backend's URL.
4. Update the backend's `CORS_ORIGINS` to the frontend's real URL and
   redeploy the backend (env var changes typically require a restart).
5. Optionally run `python -m app.seed` once (same one-off-command
   mechanism as step 2) to get the clearly-labeled demo accounts.
