# SideQuest — Implementation Roadmap

Deadline: final submission and discussion by **31 March 2027**. Scope: R01–R06 only. Every slice ends with tests and a docs update.

Stack (decided 13 Dec 2026): **JavaScript (ES modules) + Express 5 + PostgreSQL** backend, **React + Vite (JavaScript)** frontend, Leaflet/OSM, SSE, Vitest + Playwright, Docker Compose.

## TECWEB early delivery — Friday 18 December 2026

Required (Appendix B, "Early route delivery"): **preliminary backend source code + README + one-page project summary sheet**. ZIP named `TW_2627_019.zip` (no `node_modules`, no `.env`), uploaded to GigaMail as a transfer link, email subject `[TECWEB2627] Early Delivery 2627_019`, institutional addresses in CC. Check the recipient addresses in the original Italian brief (the machine translation merged them).

| Day | Work | SRS | Must / nice |
|---|---|---|---|
| Fri 11 | Commit current docs. Docker Compose with PostgreSQL; backend folder structure; DB connection; `/api/health` checks the DB | NFR-7, NFR-8 | Must |
| Sat 12 | Schema migration: users, sessions, categories, missions, objectives, instances, notifications | §6 System Design | Must |
| Sun 13 | Register / login / logout, Argon2id, PostgreSQL sessions, lockout | R01.1–R01.3 | Must |
| Mon 14 | Profile, password change, admin seed, admin users + categories, 401/403 | R01.4–R01.8 | Must |
| Tue 15 | Missions: create / edit / publish / withdraw / delete, validation, 403/404, edit lock | R02 | Must |
| Wed 16 | Public list + search + filters + summary that strips secret objectives; accept with transaction and server deadline | R03, R04.1–R04.4 | Must (R03) / Nice (R04) |
| Thu 17 | OpenAPI page, seed data, API tests for auth + secret stripping, README, summary sheet | B.2, B.3 | Must |
| Fri 18 | Fresh-clone test (`docker compose up` < 5 min), build ZIP, upload, send email | — | Must |

## Full plan to 31 March 2027

| Milestone | Target | Deliverable | SRS |
|---|---|---|---|
| **M0 Foundation** | 18 Dec 2026 (TECWEB early) | Backend to TypeScript, layered folders (`domain/`, `services/`, `repositories/`, `http/`), PostgreSQL + migrations, Docker Compose (`db`, `backend`, `frontend`), `.env.example`, error format, OpenAPI skeleton, Vitest running, Vite React app with routing and layout | NFR-1, NFR-7, NFR-8 |
| **M1 Accounts & admin** | 10 Jan 2027 | Register/login/logout, Argon2id, session cookie, lockout, profile, password change, admin users and categories, seed admin | R01 |
| **M2 Missions** | 24 Jan 2027 | Mission form with validation, draft/publish/withdraw/delete, edit lock with row locking, creator preview | R02 |
| **M3 Exploration** | 7 Feb 2027 | Paginated list, search, filters with viewer status, public summary with secret-objective stripping, Leaflet map with list fallback | R03 |
| **M4 Participation (core)** | 28 Feb 2027 | Atomic idempotent acceptance, deadlines, lazy and scheduled expiry, progressive unlocking, proof upload and validation, abandon, completion, scoring, active-mission screen with countdown | R04, R05 |
| **M5 Personal area & notifications** | 14 Mar 2027 | My missions / My participations, notification storage, SSE stream, polling fallback, replay, unread count, 5-minute warning | R06 |
| **M6 Hardening & delivery** | 28 Mar 2027 | Seed of 12 Naples missions, ≥10 Playwright E2E tests, unit tests for ≥4 methods, SonarQube report, responsive/accessibility pass, final design/testing chapters, git evidence, ZIP + PDF | NFR-4–NFR-9, Appendix B/C |

Priority if time runs short: M4 (secret timed missions) is the defining feature; finish it before polishing M5/M6 extras.
