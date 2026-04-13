# Medical Dashboard — HTIC IIT Madras

Doctor Dashboard System with patient management, medical media upload, async processing and role-based access control.


## Running the project

```bash
git clone https://github.com/Piyushjhajharia/medica-dashboard.git

cd medica-dashboard
=======
cd medical-dashboard

cp .env.example .env
docker-compose up --build
```

Frontend: http://localhost:3000  
API Docs: http://localhost:8000/docs

## Default accounts

Admin: admin@hospital.com / Admin@1234  
Doctors can self-register at http://localhost:3000/register



## System Architecture


![System_Architecture_and_Database_Scheme](system_architecture.png)





**Request flow:**
1. Browser sends request to Nginx
2. Nginx serves React static files OR proxies `/api/*` to FastAPI
3. FastAPI validates JWT, checks RBAC, runs business logic
4. For media uploads — Celery task dispatched to Redis queue immediately
5. API returns `PENDING` status — never blocks on processing
6. Worker picks up task, generates thumbnail, extracts metadata
7. DB updated to `COMPLETED` — frontend polls `/status` every 3 seconds



## Technology Decisions

| Layer       | Technology       |                                                Why                                                                |
|-------------|------------------|-------------------------------------------------------------------------------------------------------------------|
| Backend     | FastAPI (Python) | Async-native, auto Swagger docs at `/docs`, Pydantic validation, fastest Python framework for I/O-heavy workloads |
| Database    | PostgreSQL 15    | Full-text search via `tsvector` + GIN index, JSONB for metadata storage, reliable ACID transactions               |
| Job Queue   | Celery + Redis   | Industry-standard async processing. Redis doubles as both broker and result backend — one less service            |
| Auth        | JWT (HS256)      | Stateless — no session store needed. Scales horizontally without shared state                                     |
| ORM         | SQLAlchemy async | Works natively with FastAPI async. Fine-grained query control. `expire_on_commit=False` for async safety          |
| Frontend    | React + Vite     | Fast HMR builds, component-based, hooks for state management                                                      |
| Web Server  | Nginx (Alpine)   | Production-grade static serving, reverse proxy, handles concurrency efficiently                                   |
| Containers  | Docker Compose   | Single-command setup. Healthchecks ensure correct startup order                                                   |


## Design Trade-offs

| Decision         | Chose                          | Alternative             | Reason                                                                                             |
|------------------|--------------------------------|-------------------------|----------------------------------------------------------------------------------------------------|
| Search           | PostgreSQL FTS + GIN Index     | Elasticsearch           |FTS handles 100k+ patients at O(log n). Elasticsearch adds ops complexity with no benefit at    this                                                                           this scale. Trade-off: less sophisticated ranking                                                   |
| Media Storage    | Local Filesystem               | AWS S3                  | Simpler for this scope, no cloud dependency. Trade-off: not horizontally scalable. Production would                                                                           use S3 + presigned URLs                                                                            |
| Video Thumbnails | Simulated (ffmpeg placeholder) | Full ffmpeg             | ffmpeg is a heavy system dependency. Image thumbnails work fully via Pillow. Honest and documented |
| Pagination       | Offset-based                   | Cursor-based (keyset)   | Simpler implementation. Works well at 100k records. Cursor pagination is the clear upgrade path for                                                                             millions of records                                                                                |
| Auth tokens      | JWT only (60min expiry)        | JWT + Refresh Tokens    | Simpler flow. Trade-off: users re-login after 60 min. Refresh tokens would improve UX at cost of                                                                              added complexity                                                                                   |
| Background Jobs  | Celery + Redis                 | FastAPI BackgroundTasks | FastAPI BackgroundTasks run in-process — server restart loses pending jobs. Celery survives                                                                         via `task_acks_late=True`                                                                         |

---

## Search Strategy — 100,000+ Patients

Naive `LIKE '%name%'` does a full table scan — O(n). Unacceptable at scale.

**Four indexed strategies combined:**

```
Search Query
    │
    ├── Full-Text Search (tsvector + GIN index)      → O(log n) — name/notes matching
    ├── RBAC Filter (doctor_id B-Tree index)         → O(log n) — doctor sees own patients only  
    ├── Tag Filter (junction table subquery)         → O(log n) — filter by medical tags
    └── Date Range (created_at B-Tree index)         → O(log n) — registration date filter
```

**Indexes created:**

```sql
-- Full-text search via GIN (most important)
CREATE INDEX ix_patients_search_vector ON patients USING gin(search_vector);

-- Composite index for RBAC + date sort in single scan
CREATE INDEX ix_patients_doctor_created ON patients(doctor_id, created_at);

-- Media lookup per patient
CREATE INDEX ix_media_patient_id ON media(patient_id);

-- Filter pending/processing tasks for worker
CREATE INDEX ix_media_status ON media(status);
```

**Auto-updated search vector via DB trigger:**
```sql
CREATE OR REPLACE FUNCTION update_patient_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector := 
    setweight(to_tsvector('english', coalesce(NEW.full_name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.notes, '')), 'B');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

```
---

## RBAC Design

```
Admin  ──→  Full system access (view all, delete patients, list users)
Doctor ──→  Own assigned patients only (create, view, update, upload media)
```

Enforced at the API dependency level — no route handler checks roles manually:

```python
# All authorization centralized in core/dependencies.py

async def require_admin(current_user = Depends(get_current_user)):
    # blocks anyone who is not an admin → 403

async def require_doctor(current_user = Depends(get_current_user)):
    # doctors and admins both allowed

async def require_doctor_only(current_user = Depends(get_current_user)):
    # only actual doctors — admins cannot create patients

def check_patient_access(patient, current_user):
    # admin → always allowed
    # doctor → only if patient.doctor_id == current_user.id
```

**Permission matrix:**

| Action              | Admin          | Doctor        |
|---------------------|----------------|---------------|
| View all patients   | ✅            | ❌            |
| View own patients   | ✅            | ✅            |
| Create patient      | ❌            | ✅            |
| Update patient      | ✅            | ✅ (own only) |
| Delete patient      | ✅            | ❌            |
| Upload media        | ✅            | ✅            |
| List all users      | ✅            | ❌            |
| Register as Admin   | ❌            | ❌            |

**Only one admin allowed** — backend returns 409 if a second admin tries to register.

---

## Async Processing Flow

```
1. Doctor uploads file via POST /patients/{id}/media
         │
2. API validates file (size, real MIME type via python-magic)
         │
3. File saved to disk → DB record created (status = PENDING)
         │
4. API dispatches Celery task → returns PENDING immediately 
         │
         └──── [Meanwhile in background] ────────────────────┐
                                                             │
5. Celery worker picks up task → status = PROCESSING         │
         │                                                   │
6. Thumbnail generated (Pillow, max 200x200, JPEG)           │
   Metadata extracted (dimensions, format, file size)        │
         │                                                   │
7. DB updated → status = COMPLETED                           │
   thumbnail_path and extracted_metadata saved               │
         │                                                   │
8. Frontend polls /status every 3 seconds until done ◄───────┘
```

**Reliability built-in:**
- `task_acks_late=True` — task not acknowledged until fully complete. Worker crash = task re-queued
- 3 retries with 30-second delays on failure
- `worker_prefetch_multiplier=1` — one task per worker, fair distribution
- FAILED status stored with error message for debugging

---


**Key design decisions:**
- UUID primary keys — non-sequential, prevents ID enumeration attacks
- `ondelete=CASCADE` on media → deleting patient removes all their files
- `ondelete=SET NULL` on doctor_id → deleting a doctor preserves patient records
- JSONB for `extracted_metadata` — indexable, flexible schema for image/video properties

---

## API Endpoints

Full interactive docs: http://localhost:8000/docs

| Method | Endpoint                                    | Access                    | Description               |
|--------|---------------------------------------------|---------------------------|---------------------------|
| POST   | /api/v1/auth/register                       | Public (Doctor role only) | Self-register as doctor   |
| POST   | /api/v1/auth/login                          | Public                    | Login → JWT token         |
| GET    | /api/v1/users/me                            | Authenticated             | Current user profile      |
| GET    | /api/v1/users/                              | Admin only                | List all users            |
| GET    | /api/v1/patients                            | Doctor + Admin            | Search + filter + paginate|
| POST   | /api/v1/patients                            | Doctor only               | Create patient record     |
| GET    | /api/v1/patients/{id}                       | Doctor (own) + Admin      | Get patient with media    |
| PUT    | /api/v1/patients/{id}                       | Doctor (own) + Admin      | Update patient            |
| DELETE | /api/v1/patients/{id}                       | Admin only                | Delete + cascade media    |
| POST   | /api/v1/patients/{id}/media                 | Doctor + Admin            | Upload → async processing |
| GET    | /api/v1/patients/{id}/media/{mid}/status    | Doctor + Admin            | Poll processing status    |
| GET    | /api/v1/patients/{id}/media/{mid}/file      | Doctor + Admin            | Stream actual file        |
| GET    | /api/v1/patients/{id}/media/{mid}/thumbnail | Doctor + Admin            | Serve thumbnail           |
| GET    | /health                                     | Public                    | Docker health check       |



## Docker Setup

```
docker-compose up --build
```

Five containers, correct startup order enforced via healthchecks:

```
db (healthcheck: pg_isready)
    ↓
redis (healthcheck: redis-cli ping)
    ↓
backend + worker (wait for db + redis healthy)
    ↓
frontend (waits for backend)
```

| Container | Image                    | Port    | Notes                                     |
|-----------|--------------------------|---------|-------------------------------------------|
| db        | postgres:15-alpine       | 5432    | Named volume for data persistence         |
| redis     | redis:7-alpine           | 6379    | Broker + result backend                   |
| backend   | Custom Dockerfile        | 8000    | Shares media_files volume with worker     |
| worker    | Custom Dockerfile.worker | —       | Same codebase, sync SQLAlchemy (psycopg2) |
| frontend  | Multi-stage Dockerfile   | 3000→80 | Node builds → Nginx serves                |

**Multi-stage frontend build** — Node.js builds React into static files, Nginx serves them. Final image has no Node.js — smaller and more secure.

---

## Logging & Observability

Structured JSON logging via `structlog`. Every significant event captured:

| Event                      | Fields Logged                                        |
|----------------------------|------------------------------------------------------|
| Every API request          | method, path, status_code, duration_ms, client_ip    |
| User login/register        | user_id, role                                        |
| Media upload               | media_id, task_id, patient_id, size_bytes, mime_type |
| Worker task start/complete | media_id, task_id, processing stage                  |
| Auth failures              | email, failure reason                                |
| RBAC violations            | user_id, patient_id, role attempted                  |
| Unhandled exceptions       | path, method, error type + full traceback            |

Dev environment → colored console output  
Production → JSON format for log aggregators (Datadog, CloudWatch)

---

## Project Structure

```
medica-dashboard/
├── docker-compose.yml
├── .env.example
├── README.md
├── scripts/
│   └── init.sql                   # DB indexes + tsvector trigger
├── backend/
│   ├── Dockerfile                 # FastAPI server
│   ├── Dockerfile.worker          # Celery worker
│   ├── requirements.txt
│   └── app/
│       ├── main.py                # App startup, middleware, routes
│       ├── core/
│       │   ├── config.py          # Pydantic settings, env vars
│       │   ├── security.py        # JWT + bcrypt password hashing
│       │   ├── logging.py         # structlog configuration
│       │   └── dependencies.py    # RBAC dependency injection
│       ├── db/
│       │   └── session.py         # Async SQLAlchemy engine + session
│       ├── models/models.py       # SQLAlchemy ORM models
│       ├── schemas/schemas.py     # Pydantic request/response schemas
│       ├── services/
│       │   ├── patient_service.py # Patient business logic + search
│       │   └── media_service.py   # File upload + Celery dispatch
│       ├── workers/
│       │   ├── celery_app.py      # Celery configuration
│       │   └── tasks.py           # Background processing tasks
│       └── api/routes/
│           ├── auth.py            # /auth/login, /auth/register
│           ├── patients.py        # /patients CRUD + search
│           ├── media.py           # /patients/{id}/media
│           └── users.py           # /users/me
└── frontend/
    ├── Dockerfile                 # Multi-stage: Node build → Nginx serve
    ├── nginx.conf                 # SPA routing + API proxy
    └── src/
        ├── App.jsx                # Routes + PrivateRoute guard
        ├── hooks/useAuth.jsx      # Auth context + token management
        ├── services/api.js        # Axios + interceptors + tag query builder
        └── pages/
            ├── Login.jsx
            ├── Register.jsx
            ├── Dashboard.jsx      # Patient list + search + filters
            ├── PatientDetail.jsx  # Patient info + media upload + gallery
            └── CreatePatient.jsx
```



## Notes

- Video thumbnail generation is simulated (ffmpeg placeholder) — image thumbnails work fully with Pillow
- Media stored on local filesystem — S3 + presigned URLs would be the production choice
- Search uses PostgreSQL FTS with GIN index — handles 100k+ patients efficiently without Elasticsearch
=======
## Notes:
Media storage is local filesystem for now — would swap to S3 in production. Video thumbnail generation is simulated (ffmpeg placeholder) — image thumbnails work fully with Pillow.

