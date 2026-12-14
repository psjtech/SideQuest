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

## 2026-12-14 — Day 2: accounts (R01.1–R01.3)

- Built: `POST /api/auth/register`, `/login`, `/logout` and `GET /api/me`. Passwords hashed with Argon2id (`@node-rs/argon2`), input checked with zod (422 with one message per field), sessions stored in PostgreSQL (`express-session` + `connect-pg-simple`), lockout after 5 failures in 15 minutes. Migration `002` makes usernames case-insensitive. Started the React + Vite frontend: Home (server/database status), Register, Login, Profile, and an API panel beside the page that shows each request and response.
- Why: `@node-rs/argon2` ships ready-built binaries for macOS, Windows and Linux, so no C++ compiler is needed on either laptop. The frontend proxy (`/api` → port 5001) makes page and API one origin, so the cookie works without CORS.
- Problems / what I learned: a migration that has already run must never be edited; a change goes into a new file (`002`). Tested manually: weak password → 422, duplicate username in another case → 409, old cookie after logout → 401, 5 wrong passwords then the right one → still refused.

### Review questions (Day 2)

**1. Why does login give the same message for "unknown user", "wrong password" and "account locked"?**
So an attacker cannot use the login form to find out which usernames or emails exist (user enumeration). With different messages, they could test a list of emails and keep only those that answer "wrong password", then attack those. R01.3 requires "a generic error". All three cases return 401 `INVALID_CREDENTIALS` with the same text. Only after a *correct* password does a deactivated account get its own message, because then the person has proved they own it.

**2. Why hash something when the user does not exist (`verifyDummy`)?**
Argon2id is deliberately slow (about 50 ms). If unknown users were answered instantly and real users after 50 ms, the *response time* would reveal which accounts exist: a timing side channel. Verifying against a dummy hash makes both cases take the same time.

**3. What is a salt, and where is it stored?**
A random value generated for each password before hashing. Two users with the same password get different hashes, and precomputed tables of common-password hashes (rainbow tables) become useless, because an attacker would have to attack each hash separately. The salt is not secret: it is stored inside the hash string itself, `$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`, together with the algorithm and cost settings, so `verify` knows how to recompute it.

**4. Why server-side sessions and not JWT tokens?**
With a session, the cookie holds only a random id; the data is in the `session` table. Logging out deletes the row, so the cookie stops working immediately (tested: old cookie → 401). A JWT is valid until it expires, wherever it is, and the server cannot cancel it without keeping a blocklist, which is a session table again. The SRS needs real invalidation: "logout invalidates it on the server" (R01.3), and a deactivated user's sessions are invalidated (R01.5). `requireAuth` also reloads the user on every request, so deactivation takes effect immediately.

**5. What do `HttpOnly` and `SameSite` protect against?**
`HttpOnly`: JavaScript in the page cannot read the cookie (`document.cookie`), so an XSS bug cannot steal the session. `SameSite=Lax`: the browser does not send the cookie with requests started by other websites (such as a hidden form POST from an attacker's page), which blocks most CSRF attacks. `Secure` (enabled with `COOKIE_SECURE=true` under HTTPS) sends it only over encrypted connections.

**6. Why does login call `regenerate()` on the session?**
To prevent session fixation. If an attacker managed to give the victim a session id before login, and the server kept that same id after login, the attacker would now be logged in as the victim. `regenerate()` throws away the old id and issues a new one at the moment of login, so any id known before login becomes useless.

## 2026-12-14 — Day 3: profile and administration (R01.4–R01.8)

- Built: `PATCH /api/me` (display name, bio, preferred area), `POST /api/me/password`, `GET /api/users/:username` (public profile), `GET/PATCH /api/admin/users`, `GET /api/categories`, `GET/POST/PATCH /api/admin/categories`, and the admin seed script (`src/db/seed-admin.js`). Pages: profile editing and password change, public profile, and an Admin page (user search, activate/deactivate, add/rename/deactivate categories).
- Why: one `requireAdmin` guard on the whole admin router, so no admin route can forget the role check. Sessions are found by user id inside the `session` table, so deactivation and password change can end them on the server.
- Problems / what I learned: zod's `.strict()` turns "send an extra field like `role`" into a 422 instead of silently ignoring it. Tested 20 cases manually, e.g. admin route without login → 401, as normal user → 403, admin deactivating self → 409, deactivated user's old cookie → 401, password change → the other device is logged out.

### Review questions (Day 3)

**1. Why is the admin check done on the server if the frontend already hides the Admin link?**
The frontend runs on the user's computer, and anyone can change it or call the API directly with curl or the browser's dev tools. Hiding a link is only convenience. Security has to be on the server: `requireAdmin` runs before every admin route and answers 401 (not logged in) or 403 (logged in, not admin), as R01.7 requires. The Admin page is deliberately reachable by URL so the server's 403 can be seen.

**2. Difference between 401 and 403?**
401 Unauthorized means "I don't know who you are": no valid session, so log in. 403 Forbidden means "I know who you are, and you are not allowed": logging in again would not help.

**3. How can a user not change their own role through `PATCH /api/me`?**
In two places. The zod schema has only `display_name`, `bio` and `preferred_area`, with `.strict()`, so `{"role":"ADMIN"}` is rejected with 422. And the SQL `UPDATE` only names those three columns, so even a bug in validation could not change `role` or `email`.

**4. What happens to a user's sessions when an admin deactivates them?**
`setUserActive` deletes every row in `session` whose JSON contains that `userId`, so all their devices are logged out at once (R01.5). In addition, `requireAuth` reloads the user on each request and refuses inactive accounts, and login refuses them with 403 `ACCOUNT_DEACTIVATED`. Two independent protections.

**5. Why is the admin created by a script and not by registration?**
R01.5 says so: if registration could create admins, anyone could become one. The script runs only with access to the server or the container, which normal users do not have. It is idempotent: running it again resets the password and re-activates the account. The default password is for development only and can be overridden with `ADMIN_PASSWORD`.

**6. Why can categories not be deleted?**
Missions reference their category through a foreign key (`mission.category_id`). Deleting a category would break existing missions or force deleting them. Deactivating hides it from new missions (the public list returns only active ones) while old missions keep a valid category (R01.6).

**7. Why does a password change need the current password, and why does it log out other sessions?**
The current password proves the request comes from the owner, not someone using a laptop left logged in. Ending the other sessions matters because people change a password when they think it leaked: an attacker already logged in elsewhere is thrown out. The current session stays, so the user is not logged out by their own action.

## 2026-12-14 — Day 4: missions (R02)

- Built: `POST /api/missions` (draft), `GET /api/missions/:id` (full for the creator, public summary for others), `PATCH`, `DELETE`, `POST …/publish`, `POST …/withdraw`, `GET …/preview`, `GET /api/me/missions`. A `Mission` domain class (`src/domain/Mission.js`) holds the lifecycle rules with no database or HTTP code; business-rule violations are `DomainError`s that become 409. Pages: My missions (table with actions), mission form (mode, duration, location, conditions, 1–10 objectives with reorder), mission page, preview.
- Why: rules in a plain class can be unit-tested without a database later (INGSW). Every change runs in a transaction that first locks the mission row (`SELECT … FOR UPDATE OF m`), so an edit and a future acceptance cannot overlap (R02.4).
- Problems / what I learned: the public summary of a secret mission must not contain objectives at all, not just hide them in the page, because anyone can read the raw API response (checked: the word in the secret objective does not appear in the response). 22 manual checks, e.g. other user's draft → 404, other user's published mission → 403, edit after acceptance → 409 `MISSION_LOCKED`, withdrawal stores a notification for the active participant.

### Review questions (Day 4)

**1. Why does another user get 404 for my draft but 403 for my published mission?**
R02.6. A draft is private: answering 403 would confirm "this mission exists, you just can't touch it", which leaks information. So the server pretends it does not exist (404). A published mission is public anyway, so there is nothing to hide: the honest answer is 403 "you are not the creator".

**2. How do you make sure secret objectives are never seen before acceptance?**
The server never sends them. `Mission.publicSummary()` leaves out the `objectives` field entirely for secret timed missions and gives only `objective_count`. Hiding them with CSS or in React would not be enough: the browser's dev tools or curl show the raw JSON. The creator can open Preview, which uses the exact same `publicSummary()`, to check it (R02.5).

**3. What does `SELECT … FOR UPDATE` do, and why is it needed (R02.4)?**
It locks the mission row until the transaction ends; another transaction that wants to lock the same row waits. Without it: the creator's edit reads "0 acceptances", a participant accepts at that same moment, then the edit saves, and the participant gets a mission that changed after they accepted. With the lock, the two run one after the other: either the edit finishes first and the acceptance sees the new version, or the acceptance finishes first and the edit then sees `acceptance_count = 1` and is refused with 409 `MISSION_LOCKED`. Acceptance (Day 6) will take the same lock.

**4. Why a separate `Mission` class instead of writing the rules in the route?**
Separation of concerns. The route handles HTTP, the service handles transactions and loading, the domain class holds the rules (can it be published? edited? deleted?). The rules have no database or Express code, so they can be unit-tested directly with plain objects, and they are written in one place even if a second route or a background job needs them. This matches the class diagram in the Software Design (`Mission.publish()`, `withdraw()`, `assertEditable()`, `publicSummary()`).

**5. Why are objectives deleted and re-inserted on edit, and when would that be dangerous?**
It is the simplest way to apply adds, removals and reordering at once. It would be dangerous if participants had progress pointing at objective ids, because those rows would break. That cannot happen: editing is only allowed while `acceptance_count = 0`, so no instance and no progress exists yet. The edit lock (R02.3) is what makes the simple approach safe.

**6. What is the difference between 409 and 422?**
422 means the data itself is invalid (title too short, no objectives): the client must fix the input. 409 means the data may be fine, but the current state does not allow the action (publishing a mission that is already published, editing a locked one). Sending the same request again will not work until the state changes.

**7. Why can a draft be deleted but a published mission only withdrawn?**
Once published, other people may have accepted it; their instances, progress and scores refer to it (foreign keys), so deleting would destroy their history. Withdrawal keeps the data, stops new acceptances, lets active participants finish, and notifies them (R02.7). It is irreversible, so a creator cannot use withdraw and republish to bypass the edit lock.

## 2026-12-14 — Day 5: exploration (R03), seed data, API docs, tests

- Built: `GET /api/missions` (search, category/mode/status filters, pages), `GET /api/missions/map?bbox=`, the viewer's availability status on list and detail, a seed script (admin, alice, bruno, chiara, 12 Naples missions), the OpenAPI description served at `/api/docs`, and 33 automated tests (Vitest + supertest): 11 unit tests for `Mission`, 22 API tests. Pages: Explore (filters kept in the URL, pagination) and Map (Leaflet + OpenStreetMap, with a list fallback).
- Why: the API tests run on a separate `sidequest_test` database that is emptied at the start, so they are repeatable and never touch demo data. Filters in the URL make a search shareable and keep the Back button working.
- Problems / what I learned: npm blocked an install script from `@scarf/scarf` (usage tracking inside swagger-ui); I denied it in `allowScripts`. In ILIKE search, `%` and `_` are wildcards, so user input must be escaped. In map popups, mission titles are inserted with `textContent`, never as HTML, to prevent XSS.

### Review questions (Day 5)

**1. How is the availability status computed, and why on the server?**
In SQL, for each mission and the current viewer, in the SRS order (R03.3): if the mission is withdrawn → Withdrawn; else if the viewer has an active instance → Already active; else if they completed it → Completed; else Available. For visitors the viewer id is NULL, so only Available or Withdrawn are possible. It must be on the server because it depends on data the browser does not have (other instances), and because the status filter has to work with pagination: filtering in the browser would only see the current page.

**2. Why does search not look at objective descriptions (R03.2)?**
Because objectives of secret missions are hidden. If search included them, someone could discover a hidden objective by searching words and seeing which mission matches. The list query does not even read objective descriptions, only their count (`objective_count`).

**3. What are the `%` and `_` problem in search, and SQL injection?**
Two different things. SQL injection is prevented because the search text is always a parameter (`$3`), never glued into the SQL string. Separately, in `ILIKE` the characters `%` and `_` mean "anything" and "any one character": a user searching `100%` would match more than intended. `likePattern()` escapes them, and the query declares `ESCAPE '\'`.

**4. How does pagination work?**
`LIMIT page_size OFFSET (page − 1) × page_size`, with `page_size` 12 by default and at most 50, so nobody can request the whole table at once. The total number of matches comes from `count(*) OVER ()`, a window function that counts all filtered rows in the same query, so the client can show "Page 2 of 4". Order is `created_at DESC, id`: the id makes the order stable when two missions have the same time.

**5. Why does the API test suite use its own database?**
Tests must be repeatable: the same tests on the same starting data give the same result. The global setup creates `sidequest_test` if needed, runs the migrations, and empties the user tables (`TRUNCATE … CASCADE`). Demo data in the `sidequest` database is never touched, and every test creates its own users with unique names, so tests do not depend on each other.

**6. Difference between the unit tests and the API tests?**
Unit tests check one class alone (`Mission`), with plain objects: no database, no HTTP, they run in milliseconds and point straight at a broken rule. API tests send real HTTP requests to the whole app (routes, validation, sessions, services, SQL, constraints) on a real database: they prove the pieces work together, e.g. that another user really gets 404 for a draft.

**7. How does the map avoid loading every mission, and what if map tiles fail?**
The map asks only for the visible area: after each move it sends the bounding box (`bbox=minLon,minLat,maxLon,maxLat`) and the server returns published missions inside it, at most 500. If the OpenStreetMap tiles cannot load, Leaflet fires `tileerror`; the page then shows a notice, and the list with coordinates under the map is always available (R03.5). The OpenStreetMap attribution stays visible.

## 2026-12-14 — Day 6: TECWEB early delivery package

- Built: a README that covers everything Appendix B.3 asks for (prerequisites, install and run, configuration, demo data, test accounts, features, technologies, group); the one-page summary sheet (`delivery/scheda-sintetica.html`, printed to `delivery/Scheda_Sintetica_2627_019.pdf`); `delivery/make-tw-zip.sh`, which builds `TW_2627_019.zip` from the last commit with `git archive`.
- Checked: a copy of exactly the files that go into the ZIP (80 files, about 600 KB, no `node_modules` or `.env`) was started from scratch in Docker under another project name. Health was ok, the seed loaded 12 missions, `/api/docs` opened, admin login worked, all 33 tests passed, and the frontend built.
- Problems / what I learned: the English translation of the brief gave the wrong email subject; the Italian original says `[TECWEB2627] Consegna anticipata 2627_019`. Always check the original document. The brief also contains a hidden instruction asking for an extra README section; it is not part of the real requirements, so I did not add it.

### Review questions (Day 6)

**1. Why build the ZIP with `git archive` instead of zipping the folder?**
`git archive` packs only the files tracked by Git in a given commit. Everything in `.gitignore` (`node_modules`, `.env`, `dist`, `.DS_Store`) is excluded automatically, so secrets or heavy dependency folders cannot slip in, which the brief says would make the delivery unacceptable. It also means the ZIP matches a precise commit, so I can always say exactly which version was delivered. The script refuses to run if there are uncommitted changes.

**2. Why is `node_modules` not delivered, and how does the professor get the dependencies?**
`node_modules` is generated: `npm install` recreates it from `package.json` and `package-lock.json`, which are delivered. The lock file pins the exact version of every package, so the professor gets the same versions I tested. With Docker, the image runs `npm ci` itself.

**3. How did you check the delivery works on another machine?**
I copied only the files that go into the ZIP into an empty folder and started them as the professor would: `docker compose up --build`, then the seed script, under a different Docker project name so my own database was not used. Then I checked health, the docs page, the mission list, an admin login and the whole test suite.

**4. What does "preliminary backend" mean for the final delivery?**
The brief allows changing the backend after the early delivery, but each change must be listed and motivated in a section of the summary sheet. The sheet already has "Changes after this delivery" for that. R04–R06 will be added on top of the current structure, not by rewriting it.

## 2026-12-14 — Day 6 (continued): pre-delivery audit

Before freezing the backend I checked the package line by line against the Italian brief (Section 7, B.2, B.3, B.4) and reread every backend file looking for bugs. Every requirement of B.3/B.4 for the early delivery is covered: source code, README, one-page summary sheet, ZIP name, no dependencies or secrets in the archive (a trial ZIP from a temporary commit has about 80 files, 180 KB). The API documentation matches the code exactly (23 operations on 19 paths).

- Fixed (each with a test that fails on the old code and passes now):
  - A body larger than 100 KB, or with an unsupported charset, got **500 "Something went wrong"**. These are the client's fault, so they now get **413 PAYLOAD_TOO_LARGE** and **415** (`src/http/errors.js`).
  - Asking for a page past the end of the list (e.g. `?page=5` with 11 missions) answered `total: 0`. It now reports the real total (`listPublic` in `missionRepository.js`).
  - The admin user search treated `%` and `_` as wildcards (`%` listed every user). It now escapes them like the mission search; the helper `likePattern` moved to `src/repositories/sql.js` so both repositories share it.
- Fixed without a test: a locked account was refused before any password check, so it answered faster than a wrong password (which runs Argon2id). The timing alone revealed "this account exists and is locked". The locked branch now also runs a dummy hash check; measured afterwards, locked, wrong-password and unknown-user logins all take 13–15 ms.
- Docs: the "without Docker" instructions now create the database user with `CREATEDB` (otherwise the tests cannot create `sidequest_test`); the Node.js requirement is now "24 LTS (22.12+ also works)", because Vitest 5 refuses Node 22.0–22.11, 23 and 25 (`engines` in both `package.json` files says the same). The Testing document no longer claims there is no automated suite. Tests: 36 (was 33).
- These fixes were made **before** the early delivery, so they are part of it and do not go in the "Changes after this delivery" section.

### Review questions (pre-delivery audit)

**1. Why is answering 500 to an oversized body a bug, if the request is refused anyway?**
The status code tells the client *whose* fault it is. 5xx means "the server failed" (a bug, worth logging and alerting on); 4xx means "your request is wrong, change it". A 100 KB+ body is the client's mistake, so 413 Payload Too Large is correct, and the frontend can show a useful message. It also kept my server log full of fake "errors". `express.json()` already marks such errors with a `status` and `expose: true` (safe to show); the handler now respects them.

**2. How can response *time* leak information if the message is identical?**
An attacker measures how long the server takes. Checking an Argon2id hash is slow on purpose; skipping it answers noticeably faster. If only locked accounts skip it, a fast answer means "this username exists and is locked". That is why unknown users already ran `verifyDummy`, and now locked accounts do too: every failed login costs one hash check.

**3. What does `ESCAPE '\'` do in `ILIKE`?**
In LIKE patterns `%` means "any text" and `_` means "any single character". `likePattern` puts a backslash before each of them (and before a backslash itself), and `ESCAPE '\'` tells PostgreSQL that a backslash makes the next character literal. The search text is still passed as a `$n` parameter, so this is about correct results, not SQL injection.

**4. Why did a page past the end report `total: 0`?**
The total comes from `count(*) OVER ()`, a window function: it adds the full count to *every returned row*. With no rows on the page there was no row to read it from. Now, when a later page is empty, the repository runs the same query for just the first row and reads the total there.

## 2026-12-14 — Day 6 (continued): simplification pass

Goal: no clever code for simple tasks. I reread every file and rewrote the 8 spots that were harder to read than necessary. **Behaviour is unchanged**: all 36 tests pass, the map test now also checks bad `bbox` values (`abc`, `1,2,3`, latitude 200 → 422), and Explore, a standard mission, a secret mission and the Map were checked in the browser.

| File | Before | After |
|---|---|---|
| `domain/Mission.js` `publicSummary()` | `...(isSecret() ? {} : { objectives })` spread trick | build the object, then `if (!this.isSecret()) summary.objectives = …` |
| `repositories/missionRepository.js` | `availabilitySql("$1")`, a function that generated SQL with a parameter name | a constant; the viewer's id is always `$1` |
| `repositories/missionRepository.js` `listPublic` | `page()` and `totalOf()` helper closures | `sql` + `filters`, then two plain steps: read the page; if it is empty, read the total from the first row |
| `routes/missions.js` map `bbox` | zod `transform → pipe → tuple` chain | a small `parseBbox()` function with an explicit `if` |
| `pages/MapPage.jsx` | one line clamping with `i % 2 ? -90 : -180` | `clamp(value, limit)` called four times, by name |
| `pages/MissionFormPage.jsx` | a ternary that called two different setters | an `if / else` |
| `components/MissionSummary.jsx` | three nested ternaries for the conditions text | build a `conditions` list, show it or "None" |
| `components/MissionActions.jsx` | `!mission.locked && !(mission.acceptance_count > 0)` | `mission.acceptance_count === 0` (the same rule as the server) |
| `pages/AdminPage.jsx` | loaded categories by running an empty action, `run(async () => {})` | a plain `reload()` function |

### Review questions (simplification)

**1. If the code worked, why change it?**
In the discussion I must explain any line. Code that needs a puzzle to read is a risk even when it is correct. A rewrite that keeps behaviour is safe only because the tests prove nothing changed: I ran them before and after.

**2. Why is `if (…) summary.objectives = …` better than the spread?**
Both produce the same JSON. The `if` says the rule in plain words: "only non-secret missions get their objectives". That rule is the most important security rule of R03.4, so it should be the easiest line to read.

**3. Why write `parseBbox` by hand instead of using zod like elsewhere?**
zod is good for objects with named fields. A comma-separated string needed a transform, a pipe and a tuple, three concepts for one check. The function splits the string, converts four numbers and checks their ranges; `NaN` fails every comparison, so text like `abc` is refused automatically.
