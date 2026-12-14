# SideQuest

SideQuest is a web application where users create, discover and complete short real-world missions: exploration, photography, culture, puzzles and creative challenges. Missions are either **standard** or **secret timed**. In a secret timed mission, the objectives stay hidden until a user accepts it; they are then revealed one at a time under a countdown controlled by the server.

Università degli Studi di Napoli Federico II — Tecnologie Web + Ingegneria del Software, A.Y. 2026–2027

## Group

| | |
|---|---|
| Group ID | `2627_019` |
| Members | Pratham Singh Jamwal |
| Type | Integrated project (TECWEB + INGSW), individual group |
| Route | Early route (*percorso anticipato*); final delivery and discussion by 31 March 2027 |
| Scope | Common core R01–R06; no additional package (individual group, delivery by 31/03/2027) |

## Features in this delivery

This is the **preliminary backend** for the TECWEB early delivery (18 December 2026). A preliminary React frontend is included so the backend can be tried in a browser.

| Requirement | Feature | Status |
|---|---|---|
| R01 | Registration with password rules; Argon2id hashing; login with username or email; server-side sessions in HttpOnly cookies; logout; lockout after 5 failures in 15 minutes; profile editing; password change; public profile; administrator (seed script only); user search, activation and deactivation; categories (add, rename, deactivate; no delete); 401/403 checks | Done |
| R02 | Mission creation as a draft (1–10 objectives, mode, duration, location, participation conditions); edit, publish, withdraw (irreversible), delete drafts; editing locked after the first acceptance (row lock); owner-only actions (403, or 404 for another user's draft); creator preview | Done |
| R03 | Public list with pagination; keyword search in title and presentation only; filters by category, mode and the viewer's availability status; secret objectives never sent in public responses; map endpoint by bounding box; missions of deactivated creators hidden | Done |
| R04–R06 | Acceptance and countdown, objectives with proof, scoring, personal area, notifications | Planned for the final delivery |

## Technologies

| Part | Choice | Why |
|---|---|---|
| Backend | Node.js 24 LTS (22.12+ also works), Express 5, JavaScript ES modules | One language across frontend and backend; Express 5 passes errors from async handlers to the error handler |
| Database | PostgreSQL 16, `pg` driver, plain SQL | The data is relational. Transactions, row locks (`SELECT … FOR UPDATE`), partial unique indexes and CHECK constraints enforce the SRS rules in the database itself |
| Schema | Numbered `.sql` migrations, applied automatically at startup | Reproducible schema; already-applied files are never edited |
| Validation | zod | Clear per-field error messages (422) |
| Security | Argon2id (`@node-rs/argon2`), `express-session` + `connect-pg-simple` | Salted password hashes; sessions stored in the database, so logout and deactivation take effect immediately |
| API docs | OpenAPI 3.1 + Swagger UI | Interactive documentation at `/api/docs` |
| Tests | Vitest + supertest | Unit tests for domain rules; API tests against a separate test database |
| Frontend | React 19, React Router, Vite, Leaflet + OpenStreetMap | Preliminary single-page app |
| Runtime | Docker Compose (`db`, `backend`) | Starts the whole backend with one command on macOS, Windows and Linux |

## Repository layout

```
backend/
  src/
    routes/        HTTP endpoints (input validation, authentication)
    services/      business operations and transactions
    domain/        business rules with no database or HTTP code (e.g. Mission)
    repositories/  all SQL queries (always parameterized)
    db/            connection pool, migrations, seed scripts
    http/          sessions, auth guards, error format, OpenAPI description
  tests/           unit and API tests
frontend/          React + Vite app
docker-compose.yml PostgreSQL + backend
```

## Prerequisites

- **Docker Desktop** (includes Docker Compose), the recommended way to run the backend, or **PostgreSQL 16+** installed locally.
- **Node.js 24 LTS** (22.12 or later also works; odd-numbered versions such as 23 and 25 are not supported by the test runner), for running without Docker, for the frontend and for the tests. The Docker image already uses Node.js 24.

## Run with Docker (recommended)

From the project folder:

```bash
docker compose up --build -d                        # PostgreSQL + backend; migrations run automatically
docker compose exec backend node src/db/seed.js     # demo data and test accounts
```

Then check:
- http://localhost:5001/api/health shows `{"status":"ok","database":"ok", …}`;
- http://localhost:5001/api/docs opens the interactive API documentation.

To stop: `docker compose down`. Data is kept in a Docker volume; `docker compose down -v` also deletes it.

## Run without Docker

1. Create the database user and database (once). `CREATEDB` lets the automated tests create their own `sidequest_test` database:
   ```bash
   psql -U postgres -c "CREATE USER sidequest WITH PASSWORD 'sidequest' CREATEDB;" -c "CREATE DATABASE sidequest OWNER sidequest;"
   ```
2. Configure and start the backend:
   ```bash
   cd backend
   cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
   npm install
   npm run dev                 # http://localhost:5001
   npm run seed                # in a second terminal: demo data and test accounts
   ```

## Configuration

Environment variables of the backend. Docker Compose sets them automatically; without Docker they are read from `backend/.env`, created from `backend/.env.example`.

| Variable | Example | Meaning |
|---|---|---|
| `PORT` | `5001` | HTTP port of the API |
| `DATABASE_URL` | `postgres://sidequest:sidequest@localhost:5432/sidequest` | PostgreSQL connection |
| `SESSION_SECRET` | a long random string | Signs the session cookie; required |
| `COOKIE_SECURE` | `false` | `true` only when served over HTTPS |
| `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `admin`, …, `Admin-pass1` | Optional overrides for the seeded administrator |

No real secrets are committed: `.env` is excluded, and the values above are for development only.

## Demo data and test accounts

`seed.js` creates the administrator, 3 users and 12 missions around Naples: 10 published (standard and secret timed), 1 draft and 1 withdrawn. It is safe to run again: existing users and missions are skipped.

| Username | Password | Role |
|---|---|---|
| admin | Admin-pass1 | Administrator |
| alice | Alice-pass1 | User |
| bruno | Bruno-pass1 | User |
| chiara | Chiara-pass1 | User |

The administrator can only be created by the seed script (`src/db/seed-admin.js`), never by registration (R01.5).

## API overview

Full documentation: **http://localhost:5001/api/docs** (OpenAPI 3.1; JSON at `/api/openapi.json`).

- All routes are under `/api`. Request and response bodies are JSON.
- Authentication: `POST /api/auth/login` sets the HttpOnly session cookie `sq.sid`, which the browser then sends automatically.
- Errors always have the form `{"error": {"code": "…", "message": "…"}}`. Status codes: 400 malformed JSON, 401 not logged in, 403 not allowed, 404 not found (also another user's draft), 409 not allowed in the current state, 413 body larger than 100 KB, 422 invalid input (with one message per field).

| Area | Main endpoints |
|---|---|
| Accounts | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout` |
| Profile | `GET /me`, `PATCH /me`, `POST /me/password`, `GET /me/missions`, `GET /users/{username}` |
| Missions | `GET /missions?q=&category=&mode=&status=&page=`, `GET /missions/map?bbox=`, `GET /missions/{id}`, `POST /missions`, `PATCH /missions/{id}`, `DELETE /missions/{id}`, `POST /missions/{id}/publish`, `POST /missions/{id}/withdraw`, `GET /missions/{id}/preview` |
| Administration | `GET /admin/users?q=`, `PATCH /admin/users/{id}`, `GET /admin/categories`, `POST /admin/categories`, `PATCH /admin/categories/{id}` |
| Other | `GET /categories`, `GET /health` |

## Automated tests

```bash
cd backend
npm install
npm test
```

There are 36 tests: 11 unit tests for the mission rules and 25 API tests (accounts, lockout, administration, HTTP errors, missions, search, filters, pagination, map, authorization). They need PostgreSQL on `localhost:5432`, which the Docker setup provides. The API tests use a separate `sidequest_test` database that they create and empty themselves, so demo data is never touched. End-to-end browser tests (at least 10, Playwright) are planned for the final delivery.

## Frontend (preliminary)

With the backend running:

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

During development, Vite forwards `/api` requests to the backend on port 5001. The page currently includes Explore (search and filters), Map, mission pages and form, My missions, Profile and Admin. A development-only panel on the right shows every API request and its response.

## Troubleshooting

- **Port already in use (5432, 5001 or 5173):** another PostgreSQL, backend or Vite is already running. Stop it, or stop the old containers with `docker compose down`.
- **macOS: `docker: command not found` after installing Docker Desktop:** add Docker's folder to the PATH with `echo 'export PATH="$HOME/.docker/bin:$PATH"' >> ~/.zshrc`, then open a new terminal.
