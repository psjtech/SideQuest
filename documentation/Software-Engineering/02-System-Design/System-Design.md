# Chapter: System Design

## 1. Purpose and status

This chapter describes the target architecture for Group `2627_019` (Integrated Project: TECWEB + INGSW, 1-student early route, Common core `R01–R06`; `R07–R21` are out of scope). It implements the submitted SRS ([`../01-SRS/SRS.md`](../01-SRS/SRS.md), baseline [`../SWE_2627_019.pdf`](../SWE_2627_019.pdf)); where this chapter and the SRS disagree, the SRS wins and this chapter must be corrected.

Repository status (14 Dec 2026): the Express 5 backend runs with PostgreSQL in Docker Compose; the schema and migrations, `/api/health`, all of R01 (registration, login, logout, lockout, profile, password change, public profile, admin users and categories, admin seed script) and R02 (mission create/edit/publish/withdraw/delete/preview with row locking and ownership checks) and R03 (paginated list, search, filters with viewer status, Leaflet map, OpenAPI page at `/api/docs`) are implemented with React pages; 33 automated tests (Vitest + supertest) pass. Participation (R04–R05) and notification delivery (R06) do not exist yet; everything else below is design.

Technologies already **selected by the SRS** (NFR-7, NFR-8, A-12): Argon2id password hashing, server-side sessions in HttpOnly cookies, Leaflet with OpenStreetMap, Server-Sent Events with 15-second polling fallback, OpenAPI, Docker Compose. Technologies **chosen for the implementation** (decided 13 Dec 2026): JavaScript with ES classes on Node.js, PostgreSQL, React + Vite (see §4).

## 2. Design goals

- Keep authorization, eligibility, deadlines and proof validation on the server (NFR-1, R04.4, R05.3).
- Separate mission definitions from per-user mission instances.
- Never send hidden objective descriptions or private data to unauthorized users (R03.4, DR-5, NFR-3).
- Make acceptance, completion and their notifications transactional (NFR-6, R02.4, R04.2).
- Keep domain rules testable without HTTP, database or real clock.
- Run frontend, backend and database as separate containers with one `docker compose up` (NFR-8).

## 3. Logical architecture

```mermaid
flowchart LR
  U[Visitor / participant / creator / admin] --> B[React SPA]
  B -->|JSON REST, session cookie| A[Express API]
  B -->|SSE /api/notifications/stream| A
  B -->|tiles + attribution| OSM[OpenStreetMap tiles via Leaflet]
  A --> Auth[Auth & session module]
  A --> MS[Mission service]
  A --> PS[Participation service]
  A --> NS[Notification service]
  A --> AS[Admin service]
  J[Expiry scheduler ≤30 s] --> PS
  J --> NS
  MS & PS & NS & AS & Auth --> R[(PostgreSQL)]
  PS --> F[(Private proof storage volume)]
```

| Component | Responsibility | SRS |
|---|---|---|
| React SPA | List/map exploration, search/filters, mission forms, acceptance dialog, active-mission screen with server-derived countdown, personal area, notifications, admin pages. Responsive 360–1280 px. | R03, R06, NFR-5 |
| Express API | Request parsing, input validation, session authentication, role/ownership checks, mapping domain errors to HTTP codes, OpenAPI document. | NFR-1, NFR-7 |
| Auth & session module | Registration rules, Argon2id hashing, login lockout (5 failures / 15 min), server-side session store, logout/deactivation invalidation. | R01.1–R01.3, R01.5, R01.8 |
| Mission service | Draft validation, lifecycle draft → published → withdrawn, edit lock after first acceptance, public-summary projection without secret objectives. | R02, R03.4 |
| Participation service | Atomic and idempotent acceptance, deadline computation, lazy expiry on read/write, progressive unlocking, proof validation, completion and scoring. | R04, R05 |
| Notification service | Store notifications in the same transaction as the event, push via SSE, serve history/unread count/mark-read and missed-event replay. | R06.3–R06.6 |
| Admin service | User search, activate/deactivate (not self), category add/rename/deactivate. | R01.5–R01.7 |
| Expiry scheduler | In-process job every ≤30 s: expire overdue active secret timed instances, emit five-minute warnings. | R04.5, R06.3, NFR-2 |
| PostgreSQL | Persistent accounts, sessions, missions, instances, progress, notifications, with constraints for the domain rules. | NFR-6 |
| Proof storage | Uploaded images saved outside any public static folder, served only to the owning participant. | R05.8, NFR-1 |

## 4. Technology choices and rationale

| Concern | Choice | Status | Rationale / alternative |
|---|---|---|---|
| Backend language | JavaScript (ES2022 modules and classes) on Node.js | Decided | NFR-7 requires an OO language; JavaScript classes give explicit domain classes and services. Continues the existing Node/Express base and keeps the stack small for a one-person team on a short schedule. Alternative: TypeScript (static types, but extra tooling and learning time). |
| Backend framework | Express 5 | Present | Already installed; small and well understood. |
| Database | PostgreSQL 16 | Decided | Partial unique indexes and row locks (`SELECT … FOR UPDATE`) implement DR-4 and R02.4 directly; full-text search fits R03.2. Alternative: SQLite (weaker concurrency). |
| DB access | `pg` driver with parameterized SQL; numbered `.sql` migrations applied at startup | Decided | NFR-1 parameterized queries; plain SQL keeps every constraint visible and explainable. Alternative: an ORM such as Prisma (less SQL to write, but hides the constraints). |
| Password hashing | Argon2id (`argon2` package) | Selected (R01.2) | — |
| Sessions | Server-side sessions, HttpOnly + SameSite cookie, stored in PostgreSQL | Selected (R01.3) | Server can invalidate on logout and deactivation; JWTs could not. |
| Frontend | React + Vite + TypeScript, React Router | Proposed | SPA with component structure suited to list/map/detail screens. Alternative: Vue. |
| Map | Leaflet + OpenStreetMap tiles | Selected (R03.1) | Attribution always visible; list fallback if tiles fail (R03.5). |
| Live notifications | SSE + 15 s polling fallback | Selected (R06.5) | Traffic is server → client only, so WebSocket is unnecessary. |
| Image checks | Magic-byte detection plus a decode check (e.g. `sharp`) | Proposed | R05.3 requires checking content and decoding, not trusting the MIME type. |
| API documentation | OpenAPI 3 | Selected (NFR-7) | — |
| Deployment | Docker Compose: `frontend`, `backend`, `db` | Selected (NFR-8) | — |
| Tests | Vitest (unit/API) and Playwright (≥10 E2E) | Proposed | Appendix C unit tests and Appendix B E2E tests. |

## 5. API boundary

All routes are under `/api`. Errors use `{ "error": { "code": "…", "message": "…" } }`. 401 = not authenticated, 403 = authenticated but not allowed, 404 = not found or not disclosed (another user's draft, R02.6), 409 = state conflict (locked, expired, terminal), 422 = validation failure.

| Method and route | Purpose | Access | SRS |
|---|---|---|---|
| `GET /health` | Health check | Public | — |
| `POST /auth/register` · `POST /auth/login` · `POST /auth/logout` | Account and session | Public / user | R01.1–R01.3 |
| `GET /me` · `PATCH /me` · `POST /me/password` | Own profile and password | User | R01.4, R01.8 |
| `GET /users/:username` | Public profile (username, display name, bio) | Public | R01.4 |
| `GET /admin/users?q=` · `PATCH /admin/users/:id` | Search users, activate/deactivate | Admin | R01.5, R01.7 |
| `GET /categories` · `POST /admin/categories` · `PATCH /admin/categories/:id` | Categories (no delete) | Public / admin | R01.6 |
| `GET /missions?q=&category=&mode=&status=&page=` | Paginated list/search with viewer status | Public | R03.1–R03.4, R03.6 |
| `GET /missions/map?bbox=` | Published missions with location | Public | R03.5 |
| `GET /missions/:id` | Public summary (secret objectives omitted) | Public | R03.4 |
| `POST /missions` · `PATCH /missions/:id` · `DELETE /missions/:id` | Create draft, edit (if unlocked), delete draft | Creator | R02.1–R02.3, R02.6 |
| `GET /missions/:id/preview` | Creator preview of public summary | Creator | R02.5 |
| `POST /missions/:id/publish` · `POST /missions/:id/withdraw` | Lifecycle transitions | Creator | R02.2, R02.7 |
| `POST /missions/:id/accept` | Create or return the active instance (idempotent) | User | R04.1–R04.3 |
| `GET /instances/:id` | Instance with unlocked objectives, `server_now`, `deadline_at` | Instance owner | R04.4, R04.5 |
| `POST /instances/:id/objectives/:objectiveId/complete` | Multipart note and/or image, validated | Instance owner | R05.2–R05.5 |
| `POST /instances/:id/abandon` | Abandon after confirmation | Instance owner | R05.5 |
| `GET /me/missions?status=` · `GET /me/participations?status=` | Personal area | User | R06.1, R06.2 |
| `GET /notifications?after=` · `GET /notifications/unread-count` · `POST /notifications/read` | History, unread count, mark read, replay | User | R06.5, R06.6 |
| `GET /notifications/stream` | SSE stream (`Last-Event-ID` supported) | User | R06.5 |

Every instance response includes `server_now` so the client computes `remaining = deadline_at − server_now` and corrects for its own clock offset (R04.4).

## 6. Data model

```mermaid
erDiagram
  USER ||--o{ SESSION : has
  USER ||--o{ MISSION : creates
  CATEGORY ||--o{ MISSION : classifies
  MISSION ||--|{ OBJECTIVE : contains
  USER ||--o{ MISSION_INSTANCE : attempts
  MISSION ||--o{ MISSION_INSTANCE : has
  MISSION_INSTANCE ||--o{ OBJECTIVE_PROGRESS : records
  OBJECTIVE ||--o{ OBJECTIVE_PROGRESS : for
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ LOGIN_ATTEMPT : logs
  USER {
    uuid id PK
    text username UK
    text email UK
    text password_hash
    text role "USER|ADMIN"
    bool active
    text display_name
    text bio
    text preferred_area
    timestamptz created_at
  }
  CATEGORY {
    uuid id PK
    text name UK
    bool active
  }
  MISSION {
    uuid id PK
    uuid creator_id FK
    uuid category_id FK
    text title
    text presentation
    text mode "standard|secret_timed"
    int duration_minutes "5-1440, null for standard"
    float latitude
    float longitude
    int min_completed_missions
    int min_account_age_days
    text conditions_note
    text status "draft|published|withdrawn"
    int acceptance_count
  }
  OBJECTIVE {
    uuid id PK
    uuid mission_id FK
    int position
    text description
    text proof_requirement "none|text|image|text_or_image"
  }
  MISSION_INSTANCE {
    uuid id PK
    uuid mission_id FK
    uuid user_id FK
    text state "active|completed|abandoned|expired"
    timestamptz started_at
    timestamptz deadline_at
    timestamptz ended_at
    int score
    bool warning_sent
  }
  OBJECTIVE_PROGRESS {
    uuid instance_id FK
    uuid objective_id FK
    timestamptz verified_at
    text note
    text image_path
    text note_hash
    text image_hash
  }
  NOTIFICATION {
    bigint id PK
    uuid user_id FK
    text type
    jsonb payload
    timestamptz created_at
    timestamptz read_at
  }
```

Key integrity rules enforced by the database as well as the services:

| Rule | Constraint |
|---|---|
| DR-4 one active instance per user–mission | Partial unique index on `mission_instance(user_id, mission_id) WHERE state = 'active'` |
| DR-4 one completion per user–mission | Partial unique index `WHERE state = 'completed'` |
| R05.5 objective counted once | Primary key `(instance_id, objective_id)` on `objective_progress` |
| R05.3 no duplicate proof within an instance | Unique `(instance_id, note_hash)` and `(instance_id, image_hash)` where not null |
| R02.4 no edit after first acceptance | Edit and accept both lock the mission row (`FOR UPDATE`); edit checks `acceptance_count = 0` |
| DR-6 terminal immutability | All state updates use `WHERE state = 'active'`; zero affected rows → 409 |
| Secret objective unlocking | Derived: next unlocked position = number of verified objectives + 1 (no extra table) |
| R03.6 / A-11 hidden creators | Public queries join `user.active = true` |

Notification `id` is monotonic, so it doubles as the SSE event id and the `after=` cursor for replay.

## 7. Time and expiry design

- `started_at` and `deadline_at` are set only by the server from the database clock (`now()`), stored as `timestamptz` UTC (NFR-2).
- **Lazy expiry:** every read or write of an instance first runs `UPDATE … SET state='expired' WHERE id=$1 AND state='active' AND deadline_at <= now()`. A read then returns the expired state; a write is refused with 409 (R04.5).
- **Background job:** every 15 s (≤30 s required) the scheduler expires all overdue active secret timed instances in one statement and stores expiry notifications; it also sends the five-minute warning for missions of ≥10 minutes (R06.3).
- A server restart does not extend anything, because deadlines are stored absolute values and the job catches up on start.

## 8. Security

- Argon2id hashes; generic login errors; per-account lockout after 5 failures in 15 minutes (R01.3).
- Session cookie `HttpOnly; SameSite=Lax; Secure` in production; session rows deleted on logout and on deactivation (R01.5).
- CSRF protection on state-changing requests (SameSite plus an origin check or CSRF token).
- Role and ownership checks in middleware and services; never trust IDs, roles or times from the browser.
- Validation of every input (e.g. with Zod); parameterized queries; React output escaping; request size limits (5 MB for uploads).
- Proof images stored with random names outside the web root, served via an owner-checked route (R05.8).
- Secrets only via an uncommitted `.env`; a committed `.env.example` documents the variables (NFR-1).
- Logs never contain passwords, session ids, hidden objective text or proof content.

## 9. Deployment

`docker-compose.yml` runs three services: `db` (PostgreSQL with a named volume), `backend` (runs migrations, then the API on port 5001, with a proof-upload volume), and `frontend` (static build served by nginx, proxying `/api` to the backend so cookies stay same-origin). A `seed` command provisions one administrator, three users, five categories and twelve missions around Naples (NFR-8, A-1). The backend can also run alone with `npm run dev` against any PostgreSQL (NFR-7).

## 10. Open decisions and risks

| Decision / risk | Why it matters | Action |
|---|---|---|
| React frontend not started | Needed for the final delivery. | Start after the TECWEB early delivery (18 Dec). |
| Atomic acceptance under concurrency | Core correctness of R02.4, R04.3. | Cover with a parallel-request API test. |
| SSE behind the nginx proxy | Buffering can delay events past 5 s (NFR-4). | Disable proxy buffering for the stream route; test with polling fallback. |
| OSM tile usage policy | Public tiles have usage limits. | Low demo traffic only; keep attribution; list fallback (R03.5). |
| Solo workload by 31 March 2027 | One person covers the full stack plus documentation. | Follow the milestone plan; implement vertical slices in priority order. |

## 11. Course deliverable alignment

Appendix C asks for component architecture with responsibilities and rationale, technology choices, a persistent data model, UML artifacts, a containerized application and testing evidence. The final INGSW document is one PDF named `SWE_2627_019.pdf`, with source code submitted separately as one ZIP. Before final submission, update this chapter to match the delivered code.
