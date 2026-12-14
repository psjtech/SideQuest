# SideQuest — Software Requirements Specification (SRS)

**Course:** Software Engineering (INGSW) & Web Technologies (TECWEB) — Channel 1  
**Institution:** Università degli Studi di Napoli Federico II — Bachelor's Degree in Computer Science  
**Academic Year:** 2026–2027  
**Group Identifier:** `2627_019`  
**Project Modality:** Integrated Project (TECWEB + INGSW) — Solo Early Delivery Route (1 Student, subject to prior instructor authorization)  
**Assigned Functional Scope:** Common Functional Core (`R01–R06`)  
**Submission Milestone:** Early INGSW SRS Delivery — December 4, 2026  

---

## Chapter 1: Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the functional, non-functional, and domain requirements for **SideQuest**, establishing a verifiable baseline for system architecture, object-oriented design, implementation, and testing. It translates the client domain description (Appendix A) and the course-specific constraints for Web Technologies (Appendix B) and Software Engineering (Appendix C) into consistent, unambiguous specifications.

### 1.2 Project Scope
**SideQuest** is a full-stack web application enabling users to create, discover, accept, and complete short missions and exploratory challenges in their local area or chosen contexts. Activities span exploration, photography, cultural discovery, puzzles, and creative tasks, accessible across desktop and mobile web browsers.

Because Group `2627_019` is an **integrated project** (TECWEB + INGSW) following the **solo early delivery route** (1 student, subject to prior instructor authorization under Section 2 of the project rules):
- **Assigned Functional Scope:** Core requirements **R01–R06** (user accounts & administration, mission creation & publication, exploration & interactive map search, secret timed mission acceptance & server-authoritative countdowns, progress & proof tracking with completion scoring, and personal area & real-time notifications).
- **Out of Scope for Early Solo Route:** Optional feature packages **A (R07–R09)**, **B (R10–R12)**, **C (R13–R15)**, **D (R16–R18)**, and **E (R19–R21)**. Note that under the cyclic package rule (`2627_019` ending in `9`, `9 mod 5 = 4`), Package E would apply only to multi-member groups or non-early solo delivery.
- **Cumulative Architectural Constraints:** Both Appendix B and Appendix C apply cumulatively—requiring a responsive Single-Page Application (SPA) front-end, an independent object-oriented REST back-end with persistent server-side storage and server-enforced authorization, an interactive map (Leaflet with OpenStreetMap data), automated unit and end-to-end tests, and containerization.

### 1.3 System Objectives
SideQuest is designed to achieve the following measurable objectives:
1. **Discovery & Exploration (`R03`):** Allow visitors and registered users to discover published missions via a searchable, filterable list and an interactive geographic map without disclosing hidden objectives prematurely.
2. **Mission Authoring (`R02`):** Enable authenticated users to create, edit (prior to participant acceptance), preview, publish, and withdraw standard or secret timed missions.
3. **Authoritative Timed Execution (`R04`):** Enforce server-side timers and atomic mission acceptance so that hidden objectives are revealed strictly after acceptance and deadlines cannot be bypassed via page reloads or client clock manipulation.
4. **Progress, Proof & Recognition (`R05`):** Track per-objective progress and optional evidence (text notes or images), enforce clear verification criteria, distinguish `completed`, `abandoned`, and `expired` outcomes, and award deterministic mission scores.
5. **Personal Area & Live Notifications (`R06`):** Provide each authenticated user with a personal dashboard of created and active/past missions alongside persistent real-time notifications delivered without manual page refresh.
6. **Security & Administration (`R01`):** Protect user data and privileged operations through back-end authentication, role-based authorization, and administrative account/platform oversight.

### 1.4 Document Organization
- **Chapter 2 (Glossary):** Standardized domain terminology used consistently across requirements, design, and testing.
- **Chapter 3 (Target Users & Personas):** Characterization of user classes and concrete personas.
- **Chapter 4 (Requirements, Constraints & Assumptions):** Assigned functional requirements (`R01–R06`), non-functional requirements, domain business rules, and documented assumptions resolving specification ambiguities.
- **Chapter 5 (Use Case Model):** UML Use Case Diagram covering `R01–R06` and requirement-to-use-case traceability.
- **Chapter 6 (Detailed Use Cases & UI Prototypes):** Alistair Cockburn tabular specifications for three significant non-authentication use cases and visual UI mockups for key user flows.

---

## Chapter 2: Glossary

| Term | Definition |
|---|---|
| **SideQuest** | The full-stack responsive web application for creating, discovering, and completing short exploratory and creative missions. |
| **Visitor** | An unauthenticated user browsing public missions via the list or interactive map. |
| **Registered User** | An authenticated user with a persisted account and editable profile who may act as a Participant and/or Mission Creator. |
| **Mission Creator** | A Registered User who authors, edits, publishes, and manages a mission. |
| **Participant** | A Registered User who accepts and executes a published mission authored by another user. |
| **Platform Administrator** | A privileged user responsible for administrative account management, platform category configuration, and operational oversight (`R01`). |
| **Mission** | A reusable activity definition containing a title, presentation, category, ordered objectives, optional geographic coordinates, mode (`standard` or `secret_timed`), and participation conditions. |
| **Objective** | A discrete task or milestone within a mission that a Participant must complete. |
| **Standard Mission** | A mission whose objectives are visible prior to acceptance and which imposes no server-enforced countdown timer. |
| **Secret Timed Mission** | A mission whose full objectives remain hidden until acceptance, at which point a server-authoritative countdown begins. |
| **Mission Instance (Participation)** | A Participant's individual execution record for a mission, storing acceptance time, server deadline, objective progress, outcome (`active`, `completed`, `abandoned`, `expired`), and awarded score. |
| **Mission Proof** | Optional or required evidence (short text description and/or image upload) attached by a Participant to support objective completion. |
| **Mission Score** | Deterministic point value awarded to a Participant upon successful mission completion based on completed objectives and a completion bonus. |
| **Availability Status** | The derived status indicating whether a mission can be accepted (`Available`, `Already Active`, `Completed`, or `Withdrawn`). |
| **Notification** | A persisted, server-generated event alert (e.g., mission acceptance, timer expiry, proof outcome, or mission withdrawal) pushed live to the user interface without manual reload. |
| **Interactive Map** | The client-side geospatial view (Leaflet + OpenStreetMap tiles) displaying georeferenced missions with proper service attribution. |

---

## Chapter 3: Target Users and Personas

### 3.1 User Roles (`R01–R06`)
1. **Visitor:** Unauthenticated user able to browse, search, filter, and inspect public mission summaries on the list and map (`R03`). Cannot create missions, accept missions, or view hidden objectives.
2. **Participant:** Authenticated user who accepts available missions, views revealed objectives, submits objective progress/proof, and reviews outcomes and notifications (`R01`, `R03–R06`).
3. **Mission Creator:** Authenticated user who drafts, previews, edits (before first participation), publishes, and withdraws missions (`R01–R02`, `R06`). Any Registered User may both create missions and participate in missions created by others, but cannot accept their own mission.
4. **Platform Administrator:** Authenticated staff/operator account authorized exclusively by the back-end to view user accounts, suspend or reactivate accounts, and manage platform mission categories (`R01`).

### 3.2 User Personas

| Persona | Profile & Context | Goals | Pain Points & Design Needs |
|---|---|---|---|
| **Marta Esposito** *(Curious Visitor, 22)* | University student browsing from a smartphone while commuting; prefers testing apps before registering. | Quickly find short local activities by keyword, category, and availability on a map or list. | May deny browser geolocation; needs manual map panning/filtering and clear pre-login summaries that explain time limits without spoiling secret missions. |
| **Luca De Santis** *(Active Participant, 25)* | Amateur photographer and casual gamer using both mobile and desktop browsers during lunch breaks. | Accept secret timed photo challenges, track objectives reliably under time pressure, upload proof, and see earned points and live alerts. | Frustrated if a page reload loses progress or skews the timer; requires an accurate server-synced countdown, clear upload validation, and instant status feedback. |
| **Sara Conti** *(Mission Creator, 31)* | Cultural tour guide creating short city puzzle trails on a desktop browser. | Draft missions with clear objectives, optional map pins, and secret time limits; preview the public view; fix typos before participants start. | Worried about accidentally leaking secret objectives in previews or breaking active participants' runs if she edits a live mission; needs strict draft/pre-start guardrails. |
| **Davide Rinaldi** *(Platform Administrator, 38)* | Platform maintainer responsible for keeping accounts and catalog metadata orderly. | Inspect registered accounts, deactivate abusive/test accounts, and maintain clean mission categories. | Requires least-privilege server-enforced access control, clear audit feedback on administrative actions, and separation from regular user flows. |

---

## Chapter 4: Functional, Non-Functional, and Domain Requirements

### 4.1 Package Assignment & Scope Traceability
For Group `2627_019`, the final digit `9` (`9 mod 5 = 4`) maps to **Package E** under the general cyclic assignment. Because this project uses the **1-student early delivery route** (final delivery by March 31, 2027, subject to prior instructor authorization), only the **Common Functional Core (`R01–R06`)** is assigned.

| Requirement ID | Summary | Status for `2627_019` (Solo Early) |
|---|---|---|
| **R01** | Account registration, login/logout, editable profile, data privacy, and admin functions | **In Scope (Core)** |
| **R02** | Authenticated mission creation, editing before start, publication, and map placement | **In Scope (Core)** |
| **R03** | Public list & interactive map exploration, keyword/category/availability filters, secret preview | **In Scope (Core)** |
| **R04** | Authenticated acceptance, hidden objective reveal, server-authoritative countdown & expiry | **In Scope (Core)** |
| **R05** | Objective progress tracking, text/image proof, outcome classification, verification & scoring | **In Scope (Core)** |
| **R06** | Personal area (created & participating missions) and persisted live notifications | **In Scope (Core)** |
| **R07–R21** | Packages A, B, C, D, and E | **Out of Scope** |

### 4.2 Detailed Functional Requirements (`R01–R06`)

#### R01 — Account, Authentication, Profile, and Administration
- **FR-01.1:** Visitors shall be able to register an account with a unique username, unique email address, and password meeting minimum strength rules.
- **FR-01.2:** Registered users shall be able to authenticate (login) and terminate their session (logout); credentials shall be stored using strong salted password hashing.
- **FR-01.3:** Authenticated users shall be able to view and update editable profile fields (display name, short bio, preferred city/area) while keeping private account fields inaccessible to other users.
- **FR-01.4:** Platform Administrators shall be able to list user accounts, activate/deactivate accounts, and manage supported mission categories via back-end-authorized administrative endpoints.

#### R02 — Creating, Editing, and Publishing Missions
- **FR-02.1:** Authenticated users shall be able to create a mission specifying: title, presentation (public summary), category (`Exploration`, `Photography`, `Culture`, `Puzzle`, `Creative Challenge`), one or more ordered objectives, optional geographic location (latitude/longitude), mode (`standard` or `secret_timed`), duration in minutes (mandatory when `secret_timed`), and participation conditions.
- **FR-02.2:** A mission shall be saved initially as a `draft` and may be explicitly published (`published`) or withdrawn (`withdrawn`) by its Creator or an Administrator.
- **FR-02.3:** A Creator shall be able to edit all fields of a mission while it is in `draft` or while `published` with zero accepted participants. Once at least one Participant has accepted the mission, objectives, mode, and duration are locked; only withdrawal remains permitted.
- **FR-02.4:** The Creator shall be able to preview the public card/detail representation prior to publishing to confirm that secret objectives are hidden.

#### R03 — Exploration, Search, and Interactive Map
- **FR-03.1:** Unauthenticated Visitors and authenticated users shall be able to browse all `published` missions in both a paginated/scrollable list view and an interactive map view (Leaflet with OpenStreetMap tiles).
- **FR-03.2:** Users shall be able to search missions by keyword (matching title or presentation) and filter by category, mission mode (`standard` vs. `secret_timed`), and availability status.
- **FR-03.3:** For a `secret_timed` mission, public list and detail endpoints shall return only preliminary metadata (title, presentation, category, location, time limit, participation conditions, and objective count) and **must strip all objective descriptions** until the user holds an active or completed participation.

#### R04 — Accepting and Managing Timed Missions
- **FR-04.1:** An authenticated user who is not the mission's Creator and meets its participation conditions may accept a `published` mission, creating a server-persisted `Mission Instance`.
- **FR-04.2:** For `secret_timed` missions, acceptance triggers an atomic server operation that records `started_at = server_now` and `deadline_at = server_now + duration_seconds`, transitions the instance to `active`, and returns the previously hidden objectives.
- **FR-04.3:** Remaining time shall always be computed from authoritative server timestamps; reloading the page, switching devices, or altering the client system clock shall never extend `deadline_at`.
- **FR-04.4:** Any attempt to read/update objectives or submit completion at or after `deadline_at` (`server_now >= deadline_at`) shall automatically transition the instance to `expired` and reject late progress mutations.

#### R05 — Progress, Proof Submission, Completion, and Scoring
- **FR-05.1:** During an `active` mission instance, the Participant shall be able to inspect unlocked objectives, mark individual objectives as completed, and attach optional or objective-mandated proof (text note up to 500 characters and/or image file up to 5 MB in JPEG/PNG/WebP format, including simulated demo uploads).
- **FR-05.2:** Server validation shall verify instance ownership, active status, non-expiration, and proof format constraints before persisting progress.
- **FR-05.3:** A Participant may explicitly abandon an `active` mission (`abandoned`), locking further progress updates on that instance.
- **FR-05.4:** When all objectives of an `active` mission are marked completed and pass verification rules before `deadline_at` (for timed missions), the server transitions the instance to `completed`, computes the **Mission Score** (`10 × completed_objectives + 20` completion bonus points), and persists the final outcome. `abandoned` and `expired` instances receive `0` points.

#### R06 — Personal Area and Real-Time Notifications
- **FR-06.1:** Each authenticated user shall have a Personal Area showing two distinct sections: **My Participations** (active, completed, abandoned, and expired instances with timers/scores) and **My Created Missions** (drafts, published, withdrawn, and participant counts).
- **FR-06.2:** The system shall generate persisted notifications for key lifecycle events: mission accepted, mission completed/expired/abandoned, proof validation outcome, and withdrawal of an active mission.
- **FR-06.3:** New notifications shall appear in the user interface automatically without manual page reload (via Server-Sent Events) and remain accessible in a notification history panel with read/unread state.

### 4.3 Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| **NFR-01** | Security & Access Control | Every protected API endpoint shall verify authentication and role/ownership authorization server-side; client UI gating alone is insufficient. |
| **NFR-02** | Time Integrity | All timed mission start times and deadlines shall originate exclusively from the server clock. |
| **NFR-03** | Confidentiality | Secret objective text, password hashes, and private account details shall never be included in unauthorized HTTP responses or client state. |
| **NFR-04** | Usability & Responsiveness | The SPA shall adapt cleanly across mobile (`≥ 360px` width) and desktop (`≥ 1280px` width) viewports for all core flows. |
| **NFR-05** | Accessibility | Interactive UI controls shall provide programmatic labels, keyboard operability, visible focus indicators, and WCAG 2.2 AA contrast. |
| **NFR-06** | Reliability & Error Handling | Validation, authorization, and network errors shall return structured JSON error codes (`4xx`/`5xx`) and actionable UI feedback preserving user form inputs. |
| **NFR-07** | Maintainability & OO Design | Back-end business rules and state transitions shall be encapsulated in object-oriented domain/service classes decoupled from Express HTTP handlers. |
| **NFR-08** | Persistence | Accounts, profiles, missions, objectives, mission instances, proof records, and notifications shall reside in a persistent server-side database. |
| **NFR-09** | Real-Time Updates | Notifications shall surface in open client sessions within 3 seconds of server emission without manual refresh. |
| **NFR-10** | Geospatial Compliance | Interactive maps shall display OpenStreetMap attribution and respect tile usage policies, with list fallback if tiles are unreachable. |
| **NFR-11** | Performance | Standard read/filter API requests shall respond within 500 ms under local demonstration load (`≤ 50` concurrent requests). |
| **NFR-12** | Portability & Deployment | Front-end, back-end, and database services shall be containerized (Docker / Docker Compose) for reproducible setup in under 5 minutes. |

### 4.4 Domain Constraints & Business Rules
1. **Definition vs. Instance Separation:** A `Mission` (authored definition) is strictly separate from a `Participation` (one Participant's execution instance).
2. **State Lifecycles:**
   - `Mission` states: `draft` → `published` → `withdrawn` (irreversible once withdrawn).
   - `Participation` states: `active` → `{completed | abandoned | expired}` (all three terminal states are immutable).
3. **Self-Participation Prohibition:** A Creator cannot accept their own mission to prevent artificial score inflation.
4. **Concurrency & Idempotency:** A Participant may have at most one `active` instance per mission at any time; duplicate accept requests return the existing `active` instance or a `409 Conflict` without creating duplicate records.
5. **Proof Verification & Scoring Rule:** Each objective declares `requires_proof` (`none`, `text`, or `image`). Server verification enforces presence and format/size constraints (`≤ 500` chars text; `≤ 5 MB` JPEG/PNG/WebP image). Upon completing all objectives in time, the Participant earns `10 × objectives_count + 20` points.

### 4.5 Documented Assumptions Resolving Ambiguities (`Appendix A.1 & A.8`)
1. **Unified User Account:** Rather than maintaining separate login systems for Creators and Participants, every Registered User holds both capabilities by default; only `Platform Administrator` requires an elevated role flag.
2. **Pre-Start Edit Boundary (`R02`):** A published mission remains editable only while zero `Participation` records reference it. Once accepted by any user, modifying objectives or timer duration is blocked to preserve fairness; the Creator may instead `withdraw` the mission (existing `active` instances are allowed to finish or expire cleanly, while new acceptances are blocked).
3. **Retry Policy (`R04`):** Once a user completes a mission (`completed`), they cannot re-accept it for additional points. If a user `abandoned` or `expired` an attempt, they may start a fresh attempt after the previous instance is closed.
4. **Simulated Locations & Proof (`A.1 Note`):** All map coordinates and image/text proofs may be simulated via browser inputs or sample fixtures during demonstrations; no physical GPS tracking or real-world travel is required.
5. **Notification Transport (`R06`):** Server-Sent Events (SSE) is adopted for lightweight one-way server-to-client push notifications, paired with database persistence so missed alerts appear on the next session login.
6. **External Map Availability (`A.8`):** If external OpenStreetMap tile servers are unavailable offline during evaluation, the list view and coordinate badges remain fully functional without blocking mission browsing or acceptance.

---

## Chapter 5: Use Case Model

### 5.1 UML Use Case Diagram (`R01–R06`)

![SideQuest UML Use Case Diagram covering R01 to R06](SideQuest-UseCase-Diagram.svg)

*(Source modeling notes: `Visitor` is generalized by `Registered User`, which acts in `Participant` and `Mission Creator` capacities; `Platform Administrator` handles `R01` administrative actions; `Map Tile Service` serves as an external supporting actor for geospatial rendering. `Accept Mission` includes `Reveal Secret Objectives` and `Start Server Countdown` for secret timed missions.)*

### 5.2 Requirement-to-Use-Case Traceability Matrix

| Requirement | Use Case(s) | Primary Actor(s) |
|---|---|---|
| **R01** Account, login, profile & admin | `UC-03` Register, Authenticate & Manage Profile; `UC-09` Administer Users & Categories | Registered User, Platform Administrator |
| **R02** Create, edit & publish missions | `UC-04` Create & Edit Mission Draft; `UC-05` Publish or Withdraw Mission | Mission Creator |
| **R03** Explore, search & map view | `UC-01` Explore & Search Missions (List & Map); `UC-02` View Mission Public Summary | Visitor, Registered User |
| **R04** Accept & manage timed missions | `UC-06` Accept Mission *(includes Reveal Secret Objectives & Start Server Countdown)* | Participant |
| **R05** Progress, proof & completion | `UC-07` Track Objectives, Submit Proof & Complete/Abandon Mission | Participant |
| **R06** Personal area & notifications | `UC-08` View Personal Area & Manage Notifications | Registered User |

---

## Chapter 6: Detailed Use Cases & UI Prototypes

In compliance with Appendix C.6.1.e, this chapter formalizes **three significant use cases** (excluding registration and authentication) using **Alistair Cockburn's tabular template**, accompanied by rapid-prototyping UI mockups. `UC-06` serves as the primary showcase for the early SRS delivery.

### 6.1 UC-06: Accept a Secret Timed Mission *(Primary Early-Delivery Showcase)*

| Field | Specification |
|---|---|
| **Use Case ID & Name** | `UC-06` — Accept a Secret Timed Mission |
| **Scope & Level** | SideQuest Application / User Goal |
| **Primary Actor** | Participant (Authenticated Registered User) |
| **Supporting Actors** | SideQuest REST API, Persistent Database, Notification Service (SSE) |
| **Goal** | Accept an eligible `secret_timed` mission, start its server-authoritative countdown, and unlock its hidden objectives without allowing premature disclosure or timer manipulation. |
| **Preconditions** | 1. Participant is authenticated with an active account.<br>2. Target mission is in `published` state and is not authored by the Participant.<br>3. Participant has no existing `active` or `completed` instance for this mission and meets stated participation conditions. |
| **Trigger** | Participant clicks **Accept Mission** on the mission summary screen. |
| **Success Guarantee (Postconditions)** | 1. Exactly one `active` `Participation` record is persisted with server-generated `started_at` and `deadline_at = started_at + duration_seconds`.<br>2. Secret objectives are returned exclusively to the authorized Participant.<br>3. An acceptance notification is persisted and emitted via SSE. |
| **Minimal Guarantee** | On any validation, authorization, or concurrency failure, no partial or duplicate `Participation` record is created, secret objectives remain concealed, and a clear error message is displayed. |
| **Main Success Scenario** | 1. Participant opens a `secret_timed` mission summary via Explore (`UC-01` / `UC-02`).<br>2. System displays preliminary metadata (title, presentation, category, location, time limit, objective count) with objective details withheld.<br>3. Participant clicks **Accept Mission** and confirms starting the timer.<br>4. Front-end sends `POST /api/missions/:id/accept`.<br>5. Back-end verifies authentication, mission `published` status, non-ownership, and absence of an existing `active`/`completed` instance.<br>6. Back-end atomically creates the `Participation` record using `server_now` to set `started_at` and `deadline_at`, and persists an acceptance notification.<br>7. Back-end returns HTTP `201 Created` with the instance payload, `deadline_at`, and unlocked objectives.<br>8. Front-end renders the unlocked objectives and a live countdown synced against `deadline_at`. |
| **Extensions** | **3a. Participant is unauthenticated:** System prompts login/registration (`UC-03`), then redirects back to the mission summary.<br>**5a. Mission was withdrawn or does not exist:** Back-end returns `404`/`409` (`MISSION_UNAVAILABLE`); UI informs Participant and refreshes list.<br>**5b. Participant is the Mission Creator:** Back-end returns `403` (`SELF_PARTICIPATION_FORBIDDEN`).<br>**5c. Concurrent/duplicate accept request:** Database uniqueness constraint prevents duplicate `active` instances; back-end returns existing `active` instance (`200 OK`) or `409 Conflict` if already `completed`. |
| **Special Requirements** | Reloading the browser, switching devices, or altering the local OS clock must not reset or extend `deadline_at`. Secret objectives must never appear in pre-acceptance HTML/JSON payloads. |

### 6.2 UC-07: Track Objectives, Submit Proof, and Complete a Mission

| Field | Specification |
|---|---|
| **Use Case ID & Name** | `UC-07` — Track Objectives, Submit Proof, and Complete a Mission |
| **Scope & Level** | SideQuest Application / User Goal |
| **Primary Actor** | Participant |
| **Supporting Actors** | SideQuest REST API, Persistent Database, Notification Service (SSE) |
| **Goal** | Record objective completions with required/optional proof before expiration and obtain an authoritative mission outcome and score. |
| **Preconditions** | Participant owns an `active` `Participation` instance whose `deadline_at` (if timed) has not passed. |
| **Trigger** | Participant marks an objective complete (attaching text/image proof if applicable) or clicks **Complete Mission** / **Abandon Mission**. |
| **Success Guarantee (Postconditions)** | Objective progress and valid proof are persisted. When all objectives pass verification before `deadline_at`, the instance transitions to `completed`, `Mission Score` is credited, and a live notification is stored and pushed. |
| **Minimal Guarantee** | Rejected proof or expired submissions do not corrupt valid prior progress; invalid form inputs are preserved in the UI with field-level errors. |
| **Main Success Scenario** | 1. Participant opens their `active` mission instance from the mission page or Personal Area (`UC-08`).<br>2. System fetches current server state, unlocked objectives, remaining server time, and completed flags.<br>3. Participant selects an uncompleted objective, enters a short description (optional or required) and/or selects an image proof file, and submits.<br>4. Back-end authenticates the user, verifies instance ownership, checks `status === 'active'` and `server_now < deadline_at`, and validates proof format/size.<br>5. Back-end persists the objective completion and proof metadata.<br>6. Back-end checks whether all mission objectives are now completed; if so, it transitions the instance to `completed`, computes `score = 10 × objectives_count + 20`, and emits a completion notification.<br>7. Front-end updates progress indicators, displays the final `completed` badge and awarded points, and shows the live notification. |
| **Extensions** | **4a. Server deadline has passed (`server_now >= deadline_at`):** Back-end transitions the instance to `expired` with `score = 0`, emits an expiration notification, and returns `409` (`MISSION_EXPIRED`); UI locks progress inputs and displays the expired state.<br>**4b. Proof validation fails (unsupported MIME type or `> 5 MB`):** Back-end returns `400` (`INVALID_PROOF`); UI keeps entered text and shows an inline error.<br>**3a. Participant chooses Abandon Mission:** Back-end transitions instance to `abandoned` (`score = 0`), persists notification, and locks further updates. |
| **Special Requirements** | Image uploads and locations can use simulated test files during demonstration; file validation must inspect MIME type and byte size on the server. |

### 6.3 UC-04 / UC-05: Create, Preview, and Publish a Mission

| Field | Specification |
|---|---|
| **Use Case ID & Name** | `UC-04/05` — Create, Preview, and Publish a Mission |
| **Scope & Level** | SideQuest Application / User Goal |
| **Primary Actor** | Mission Creator (Authenticated Registered User) |
| **Supporting Actors** | SideQuest REST API, Persistent Database, Map Tile Service |
| **Goal** | Author a valid standard or secret timed mission, verify its public preview hides secret objectives, and publish it to the SideQuest catalog. |
| **Preconditions** | User is authenticated with an active account. |
| **Trigger** | User selects **Create Mission** from the navigation bar or Personal Area. |
| **Success Guarantee (Postconditions)** | A validated mission and its ordered objectives are persisted in `published` state and immediately discoverable in Explore (`UC-01`). |
| **Minimal Guarantee** | Validation errors keep the user's unsaved form data intact or saved as a `draft`; invalid missions are never published. |
| **Main Success Scenario** | 1. Creator opens the Mission Builder form.<br>2. Creator enters title, presentation, category, participation conditions, optional map coordinates (picked on the interactive map or entered manually), mode (`standard` or `secret_timed`), and duration in minutes (if timed).<br>3. Creator adds at least one ordered objective, setting its description and proof requirement (`none`, `text`, or `image`).<br>4. Creator clicks **Save Draft** (`POST /api/missions`).<br>5. Back-end validates schema rules and persists the mission in `draft` state.<br>6. Creator clicks **Preview Public View**; system renders the exact public summary card/page, confirming secret objectives are concealed when `secret_timed` is chosen.<br>7. Creator clicks **Publish Mission** (`POST /api/missions/:id/publish`); back-end verifies ownership and completeness, transitions state to `published`, and returns `200 OK`. |
| **Extensions** | **5a. Missing required field or invalid duration (e.g., `≤ 0` for timed mission):** Back-end returns `400` (`VALIDATION_ERROR`) with per-field messages; UI highlights invalid fields without clearing entered values.<br>**2a. Creator edits a published mission before first acceptance:** Allowed via `PATCH /api/missions/:id`. If at least one Participant has already accepted, back-end returns `409` (`MISSION_LOCKED_BY_PARTICIPATION`).<br>**7a. Creator withdraws a published mission:** `POST /api/missions/:id/withdraw` hides it from Explore and notifies active Participants. |
| **Special Requirements** | Creator authorization and pre-start edit lock rules must be enforced strictly by the back-end. |

### 6.4 Visual UI Rapid-Prototyping Mockups (`C.6.1.e.ii`)

The following visual prototypes illustrate the responsive SideQuest SPA across all core workflows (`R02–R06`):
1. **Explore Missions (`R03`):** Split list and interactive OpenStreetMap/Leaflet view with keyword search, category/mode/availability filters, and mobile-friendly cards.
2. **Secret Timed Mission — Pre-Acceptance vs. Post-Acceptance (`R04` / `UC-06`):** Demonstrates hidden objective protection before acceptance and server-synced countdown + revealed objectives immediately after acceptance.
3. **Objective Progress, Proof Upload & Completion (`R05` / `UC-07`):** Shows per-objective proof submission (`text` / `image`), inline validation, abandon action, and final awarded score.
4. **Create, Preview & Publish Mission (`R02` / `UC-04–05`):** Shows mission metadata, dynamic objective builder, map pin selector, draft saving, and public preview verification.
5. **Personal Area & Live Notifications (`R06` / `UC-08`):** Shows active/past participations, created missions management, and persisted real-time SSE notification feed.

![SideQuest UI Rapid-Prototyping Mockups](SideQuest-Mockups.svg)
