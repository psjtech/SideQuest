# Development log

Write 2–3 lines per working session, in your own words: what you built, why you chose it, what went wrong.
This becomes the "Project Retrospective" for the INGSW discussion and evidence of the process.

## 2026-12-14 — Day 1: foundation

- Built: backend skeleton (Express 5, ES modules), config loaded from `.env`, PostgreSQL connection pool with a transaction helper, a migration runner, the full database schema (`001_initial_schema.sql`), one JSON error format, the `GET /api/health` route, and Docker Compose with `db` and `backend` services. Aligned all design and testing docs with the submitted SRS. Made the repo work on macOS and Windows (`.gitattributes`, README).
- Why: PostgreSQL rather than MongoDB, because the data is relational and the SRS needs multi-table transactions (NFR-6, UC-19 step 7) and uniqueness rules that the database can enforce itself. Docker so the database and backend start with one command, the same way on both laptops, and because INGSW requires containerization.
- Problems / what I learned: after installing Docker Desktop, `zsh: command not found: docker`. Docker had put its command in `~/.docker/bin`, which was not in my PATH (the list of folders the terminal searches for commands). Fixed by adding `export PATH="$HOME/.docker/bin:$PATH"` to `~/.zshrc`. Result: `/api/health` returned `"database":"ok"`, and `\dt` showed all 10 tables plus the 5 seeded categories.

### Review questions (Day 1)

**1. What happens if you start the server twice? Does the migration run again?**
No. `migrate.js` records every applied file in the `schema_migrations` table. On each start it reads that table and skips any file already listed, so only new files run. This makes startup *idempotent*: running it again changes nothing. Each file runs inside a transaction together with its `INSERT INTO schema_migrations`, so a file is either fully applied and recorded, or not applied at all.

**2. Why is the database URL in `.env` and not written in the code?**
Configuration changes between environments (my Mac, my Windows laptop, Docker, the professor's machine), but the code stays the same. Secrets such as passwords and `SESSION_SECRET` must not be committed to Git, and `.env` is in `.gitignore`. `.env.example` documents which variables exist, without real secrets. `config.js` stops the server at startup if a required variable is missing, so the error shows up immediately instead of later.

**3. Why does the backend connect to `db:5432` and not `localhost:5432` in Docker?**
Each container has its own network namespace: inside the backend container, `localhost` means the backend container itself, where no database is running. Docker Compose puts the services on a shared network and gives each one a DNS name equal to its service name, so `db` resolves to the PostgreSQL container. Outside Docker, running `npm run dev` on the laptop, `localhost:5432` is correct, because the port is published to the host. That is why `.env.example` uses `localhost`.

**4. What does `withTransaction()` do if the second of three queries fails?**
It runs `BEGIN`, then the queries. When the second query throws, it runs `ROLLBACK`, which undoes the first query too, so the third never runs. It then re-throws the error so the route returns an error response, and in `finally` it releases the client back to the pool. The database is left exactly as before: all or nothing (atomicity). This is what UC-19 extension 7a requires: "roll back the transaction … permit a retry".

**5. Which SRS rule does `instance_one_active` enforce, and why in the database?**
It is a partial unique index on `(user_id, mission_id) WHERE state = 'active'`: a user can have at most one active instance of the same mission (UC-19, extension 6d; the double-click or lost-response case). A JavaScript check alone ("is there an active one? if not, insert") has a race condition: two requests arriving at the same moment can both see "none" and both insert. The database checks the index atomically, so the second insert fails with a unique violation. The server catches that and returns the existing instance without incrementing `acceptance_count` again. The JavaScript check gives a friendly message; the database is the guarantee.
