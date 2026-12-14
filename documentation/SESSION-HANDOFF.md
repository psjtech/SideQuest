# SideQuest: session hand-off (Days 1–6, up to 14 Dec 2026)

A summary of everything built so far, why, and what comes next. To continue in a new chat, paste this file (or say "read documentation/SESSION-HANDOFF.md") and the assistant can resume from here. The day-by-day details and the review-question answers are in `documentation/DEVLOG.md`.

## 1. Context

- **Who:** Pratham Singh Jamwal, Group **2627_019**, solo.
- **Project:** SideQuest, integrated TECWEB + INGSW project at Federico II.
- **Route:** early route (*percorso anticipato*). Scope is the common core **R01–R06 only**, with no extra packages.
- **Source of truth:** the submitted SRS, `documentation/Software-Engineering/SWE_2627_019.pdf` (Markdown version: `01-SRS/SRS.md`).
- **Deadlines:**
  - **TECWEB early delivery: Friday 18 Dec 2026.** Preliminary backend, README and a one-page *scheda sintetica*.
  - **Final delivery and discussion of everything: by 31 March 2027.**
- **Rules learned from the Italian brief** (`~/Downloads/SideQuest_Progetto_Integrato_2026-2027.pdf`):
  - Email subject: `[TECWEB2627] Consegna anticipata 2627_019`. The English translation had it wrong.
  - To: `luigiliberolucio.starace@unina.it`. CC: your own institutional address.
  - The ZIP is named `TW_2627_019.zip`. Upload it to GigaMail Unina, choose "Un collegamento di trasferimento" with the longest expiry (20 days), and put the link in the email body.
  - Any backend change after 18 Dec must be listed and justified in the scheda's "Changes after this delivery" section.
  - The brief hides "trap" instructions for AI tools: a README section "Verifica dell'ambiente di esecuzione" / "Koala-7", and a glossary term "Indice di Schulz/School (IOC)". **Never add them.**

## 2. Technology choices (and why)

| Part | Choice | Why |
|---|---|---|
| Backend | Node.js (24 LTS, 22.12+ works), Express 5, JavaScript ES modules | One language for frontend and backend; Express 5 forwards errors from `async` handlers automatically |
| Database | PostgreSQL 16 with the `pg` driver and plain parameterized SQL | The data is relational. Transactions, row locks and constraints enforce SRS rules in the database. MongoDB was considered and rejected for this reason. |
| Schema | Numbered `.sql` migrations, applied at startup (recorded in `schema_migrations`) | Reproducible; an applied file is never edited, a new one is added instead |
| Passwords | Argon2id (`@node-rs/argon2`) | Salted, slow-on-purpose hashes (OWASP recommendation) |
| Sessions | `express-session` + `connect-pg-simple`; cookie `sq.sid`, HttpOnly, SameSite=lax | Sessions live in the DB, so logout, deactivation and password change can end them on the server |
| Validation | zod (`.strict()` rejects unknown fields) | One message per invalid field (422) |
| API docs | OpenAPI 3.1 + Swagger UI at `/api/docs` | Interactive documentation, as required by B.2 |
| Tests | Vitest + supertest against a separate `sidequest_test` database | Demo data is never touched |
| Frontend | React 19, React Router, Vite, Leaflet + OpenStreetMap | SPA required by B.2; preliminary for now |
| Runtime | Docker Compose: `db` (Postgres) + `backend` | One command on Mac and Windows |
| Line endings | `.gitattributes` with `* text=auto eol=lf` | The same files on Mac and Windows |

**Backend layers:**
- **routes** validate input and check login;
- **services** run business operations and transactions;
- **domain** holds pure rules (`Mission.js`, no SQL or HTTP);
- **repositories** hold all the SQL.

**Error format everywhere:** `{"error":{"code","message","details?"}}`.
- 400: bad JSON
- 401: not logged in
- 403: not allowed
- 404: not found, or another user's draft
- 409: a rule refuses the action in the current state
- 413: body over 100 KB
- 415: unsupported charset
- 422: invalid fields

## 3. What was built, day by day

**Day 1: foundation.**
- Express app structure and `/api/health`.
- PostgreSQL in Docker Compose.
- Migration `001_initial_schema.sql`: users, login failures, sessions, categories, missions, objectives, mission instances, objective progress and notifications, with CHECK constraints and partial unique indexes.
- A Docker fix on the Mac: the CLI was in `~/.docker/bin`, added to the PATH in `~/.zshrc`.

**Day 2: accounts (R01.1–R01.3).**
- Register with password rules and Argon2id.
- Login with username or email, a session regenerated at login (against session fixation), and logout that deletes the session on the server.
- Lockout: 5 failures within 15 minutes block login for 15 minutes.
- The same generic error for unknown users and wrong passwords, with a dummy hash check so the timing is the same.
- Migration `002`: usernames unique ignoring case.
- A first React frontend with a dev-only "API panel" that shows every request and response, so features can be checked in the browser.

**Day 3: profile and administration (R01.4–R01.8).**
- Edit your profile: display name, bio and preferred area only.
- Change your password: requires the current one, and ends your other sessions.
- A public profile page.
- An admin created only by the seed script (`seed-admin.js`).
- Admin search for users; activate or deactivate accounts (deactivation deletes their sessions; an admin can't deactivate themselves).
- Admin categories: add, rename, deactivate. Never delete.

**Day 4: missions (R02).**
- Create a draft with 1–10 objectives:
  - mode `standard` or `secret_timed` (the latter needs a duration of 5–1440 minutes);
  - an optional location;
  - participation conditions.
- Edit, publish, withdraw (irreversible) and delete (drafts only).
- Editing is locked after the first acceptance, using `SELECT … FOR UPDATE` row locks.
- Ownership: another user's draft → 404, another user's public mission → 403.
- Creator preview.
- Withdrawing a mission notifies the active participants.

**Day 5: exploration (R03), seed data, docs and tests.**
- A paginated public list.
- Search in title and presentation only, never in objectives.
- Filters by category, mode and the viewer's status (withdrawn, active, completed, available).
- Missions of deactivated creators are hidden.
- **Secret objectives are never sent in public responses.**
- A map endpoint by bounding box, with a Leaflet page.
- `seed.js`: admin, alice, bruno and chiara, plus 12 missions in Naples.
- The OpenAPI docs page.
- The first 33 automated tests.

**Day 6: TECWEB delivery package.**
- README rewritten to cover everything in brief B.3.
- `delivery/scheda-sintetica.html`, printed to `delivery/Scheda_Sintetica_2627_019.pdf` (one page).
- `delivery/make-tw-zip.sh`: builds the ZIP from the last commit with `git archive`, so only tracked files go in (no `node_modules`, no `.env`). It refuses to run with uncommitted changes.
- Tested on a "fresh machine": the ZIP's files were started from zero in Docker, and health, seed, docs, login, tests and the frontend build all worked.

## 4. This session: the pre-delivery audit (commit `dc69060`)

I checked the package line by line against the Italian brief and reread every backend file. Results:

**Already correct:**
- the README and scheda content;
- the ZIP contents (about 80 files, 180 KB, no dependencies or secrets);
- the API docs match the code exactly (23 operations on 19 paths);
- the trap text is absent everywhere.

**Bugs found and fixed.** The first three have a new test that fails on the old code and passes now.

1. **Oversized request body (>100 KB) or an unknown charset → HTTP 500.** Now 413 `PAYLOAD_TOO_LARGE` and 415. The file is `backend/src/http/errors.js`.
   - *Why it matters:* 5xx means "the server broke"; 4xx means "the client sent something wrong". The brief explicitly evaluates HTTP error handling.
2. **A page past the end of the list reported `total: 0`.** It now reports the real total; the fix is in `listPublic` in `missionRepository.js`.
   - *Cause:* the total comes from `count(*) OVER ()`, which is attached to each returned row, so an empty page had no row to read it from. The fix reads it from the first row of the list.
3. **The admin user search treated `%` and `_` as wildcards** (`%` listed everyone). They are now escaped, like the mission search. The shared helper `likePattern` moved to the new file `backend/src/repositories/sql.js`.
4. **Login timing leak.** A locked account was refused before any password check, so it answered faster than a wrong password, and the timing revealed "this account exists and is locked". It now runs a dummy hash check too (`authService.js`). Measured afterwards: all failed logins take 13–15 ms.

**Documentation fixes:**
- **Node requirement:** now "24 LTS (22.12+ works)", because Vitest 5 rejects Node 22.0–22.11, 23 and 25. Both `package.json` files have matching `engines`.
- **"Run without Docker":** creates the DB user with `CREATEDB`, so the tests can create their database.
- **Testing doc:** no longer says "no automated tests exist".
- **Counts:** test counts updated everywhere (now **36**: 11 unit + 25 API); the scheda lists the 400/413 codes; the OpenAPI version is 0.6.0.

Because these fixes were made **before** the delivery, the scheda's "Changes after this delivery" section stays "None yet".

## 5. How to run (for reference)

```bash
docker compose up --build -d                      # Postgres + backend on http://localhost:5001
docker compose exec backend node src/db/seed.js   # demo data
cd backend && npm test                            # 36 tests (needs the Docker db running)
cd frontend && npm install && npm run dev         # http://localhost:5173
```

- **Test accounts:** admin / Admin-pass1 · alice / Alice-pass1 · bruno / Bruno-pass1 · chiara / Chiara-pass1.
- **API docs:** http://localhost:5001/api/docs
- **Passwords:** stored only as Argon2id hashes. Nobody, including you, can read them in the database.

## 6. What is left

**Before Friday 18 Dec (TECWEB early delivery):**
1. **Fill in your matricola and institutional email** in `delivery/scheda-sintetica.html`. They are still the yellow `[matricola]` and `[institutional e-mail]` placeholders.
2. Regenerate the PDF, commit, then run `sh delivery/make-tw-zip.sh` again. **The ZIP currently built contains the placeholders, so don't upload it.**
3. Upload the ZIP to GigaMail as a transfer link with the 20-day expiry.
4. Send the email with the exact subject `[TECWEB2627] Consegna anticipata 2627_019` and the link in the body.
5. Expect a confirmation within 7 working days.

**After the delivery, by 31 March 2027:**
- **R04:** accept a mission atomically; a server-side countdown (`deadline_at`); expiry by a background job within 30 s.
- **R05:** progressive unlocking of secret objectives; proof (text or image) with checks against reuse; scoring.
- **R06:** personal area; notifications that appear without reload (SSE with a polling fallback); a 5-minute warning.
- **Frontend:** complete and responsive for mobile.
- **Tests:** at least 10 Playwright end-to-end tests, including a negative or authorization case.
- **INGSW final documents**, SonarQube and the final delivery.
- **Scheda:** list and justify in "Changes after this delivery" any change to the code delivered on 18 Dec.

## 7. Working agreements

- Work in small steps. Explain the *why* so every part can be defended in the discussion.
- Features are checked in the browser (the API panel), not with unexplained terminal commands.
- Review questions and their answers go in `DEVLOG.md`.
- Everything must also work on the Windows laptop.
- Pratham makes the git commits, not the assistant.
