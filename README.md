# SideQuest

Web application where users create, discover and complete short missions (exploration, photography, culture, puzzles, creative challenges). Missions are **standard** or **secret timed**: secret objectives stay hidden until acceptance, then unlock one at a time under a server-controlled countdown.

Università degli Studi di Napoli Federico II — INGSW + TECWEB integrated project, A.Y. 2026–2027
Group `2627_019` · solo early route · scope **R01–R06** · final delivery by **31 March 2027**

## Source of truth

The submitted SRS is the requirements baseline: [`documentation/Software-Engineering/SWE_2627_019.pdf`](documentation/Software-Engineering/SWE_2627_019.pdf), with an editable transcription in [`01-SRS/SRS.md`](documentation/Software-Engineering/01-SRS/SRS.md). Every feature, API and test must trace to a requirement ID there (R01.1 … R06.6, NFR-1 … NFR-9).

## Repository layout

| Path | Contents |
|---|---|
| `backend/` | Express 5 API in JavaScript (ES modules, classes) + PostgreSQL |
| `frontend/` | React + Vite single-page app (Leaflet map) |
| `documentation/Software-Engineering/` | SRS, System Design, Software Design, Testing chapters |
| `documentation/ROADMAP.md` | Implementation plan and milestones |

## Run

Works on macOS and Windows. Requires **Node.js ≥ 22**.

### Option A: Docker (same on both systems)

**Prerequisite:** Docker Desktop (includes Docker Compose).

```bash
docker compose up --build        # starts PostgreSQL + backend, applies migrations
```

Then open http://localhost:5001/api/health in a browser.

### Option B: without Docker

1. Install PostgreSQL 16+:
   - **macOS:** [Postgres.app](https://postgresapp.com).
   - **Windows:** the installer from [postgresql.org/download/windows](https://www.postgresql.org/download/windows/), which includes `psql`.
2. Create the database user and database (once per machine):

   ```bash
   psql -U postgres -c "CREATE USER sidequest WITH PASSWORD 'sidequest';" -c "CREATE DATABASE sidequest OWNER sidequest;"
   ```

3. Start the backend:

   ```bash
   cd backend
   cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
   npm install
   npm run dev
   ```

4. Open http://localhost:5001/api/health. It should show `"database":"ok"`.

The `.env` file is not committed, so create it on each machine.

### Demo data

Creates the administrator, 3 users and 12 missions around Naples (10 published, 1 draft, 1 withdrawn). Safe to run again.

```bash
docker compose exec backend node src/db/seed.js   # with Docker
npm run seed                                      # without Docker, inside backend/
```

| Username | Password | Role |
|---|---|---|
| admin | Admin-pass1 | Administrator |
| alice | Alice-pass1 | User |
| bruno | Bruno-pass1 | User |
| chiara | Chiara-pass1 | User |

These are development passwords only.

### API documentation

With the backend running: **http://localhost:5001/api/docs** (interactive, OpenAPI 3.1). The raw description is at `/api/openapi.json`.

### Tests

The API tests use a separate database, `sidequest_test`, created automatically; demo data is never touched. PostgreSQL must be reachable on localhost:5432 (with Docker it is).

```bash
cd backend
npm test
```

### Administrator account

The administrator is created by a seed script, never by registration (R01.5):

```bash
docker compose exec backend node src/db/seed-admin.js   # with Docker
npm run seed:admin                                      # without Docker, inside backend/
```

Development login: **admin** / **Admin-pass1** (override with `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).

### Frontend (website)

With the backend running (option A or B), in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The right-hand **API panel** (development only) shows every request the page sends and the backend's response; hide it with "Hide API".
