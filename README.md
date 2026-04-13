## Running the project

```bash
git clone https://github.com/Piyushjhajharia/medica-dashboard.git
cd medical-dashboard
cp .env.example .env
docker-compose up --build
```

Frontend opens at http://localhost:3000
API docs at http://localhost:8000/docs

## Default accounts (You can access both portals from this)
Admin: admin@hospital.com / Admin@1234


## Stack
FastAPI, PostgreSQL, Celery, Redis, React, Docker

## Search at scale
Used PostgreSQL full-text search with a tsvector column and GIN index instead of LIKE queries — LIKE with a leading wildcard does a full table scan which breaks at 100k+ rows. Also added a composite index on (doctor_id, created_at) since that's the most common query pattern.

## Notes:
Media storage is local filesystem for now — would swap to S3 in production. Video thumbnail generation is simulated (ffmpeg placeholder) — image thumbnails work fully with Pillow.
