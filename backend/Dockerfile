FROM python:3.12-slim

WORKDIR /app

# System deps for psycopg2 (compiled from source against libpq) and healthcheck curl.
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq-dev gcc curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
# Keep the complaint-contact migration explicitly present in the runtime image.
COPY alembic/versions/20261211_complaint_contact.py /app/alembic/versions/20261211_complaint_contact.py
RUN test -f /app/alembic/versions/20261211_complaint_contact.py \
    && ls -la /app/alembic/versions \
    && mkdir -p /app/app/uploads

ENV PYTHONUNBUFFERED=1
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

# Runs migrations, then the seed script (idempotent — safe to re-run), then
# starts the API. In a real production rollout you would typically run
# migrations as a separate release step rather than on every container start;
# this is kept simple here for a one-command local/demo bring-up.
CMD alembic upgrade head && python -m app.seed && uvicorn app.main:app --host 0.0.0.0 --port 8000
