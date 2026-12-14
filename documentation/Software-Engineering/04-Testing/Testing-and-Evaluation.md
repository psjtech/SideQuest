# Chapter: Testing and Evaluation

## 1. Purpose and status

This chapter defines a verification plan for the planned SideQuest behaviors. Appendix C requires a plan for one significant feature, automated unit tests using an xUnit-family or equivalent framework, and a methodological explanation using equivalence classes, boundary values and coverage criteria. It requires tests for two non-trivial methods with at least two parameters for the early path, and four such methods for the complete path. Expected results are taken from the submitted SRS (`../01-SRS/SRS.md`). R01–R03 are implemented and covered by an automated suite (Vitest + supertest, 36 tests passing on 14 Dec 2026: 11 unit tests in `backend/tests/unit/Mission.test.js`, 25 API tests in `backend/tests/api/`); the traceability table in §9 records which cases are automated. Cases for R04–R06 are still **planned**, not executed. Pass rates and coverage are reported only from real test runs.

## 2. Test objectives

- Verify the behavior described by each approved functional requirement.
- Verify server-side authorization and protection of personal data and hidden objectives.
- Verify timed-mission deadlines use server time and enforce boundaries.
- Verify UI flows at desktop and mobile widths, including keyboard access.
- Find regressions as mission behavior is added.

## 3. Test levels and strategy

| Level | Focus | Example evidence |
|---|---|---|
| Unit | Pure domain rules: eligibility, state transitions, deadline computation, objective visibility. | Test output and reviewed test code. |
| API integration | Request validation, authentication/authorization, persistence constraints, response filtering. | API test report with fixtures. |
| UI integration | Browse, accept, progress, creator form and personal history flows. | Automated browser run or recorded manual checklist. |
| System / acceptance | End-to-end scenarios against the complete application and its dependencies. | Demonstration script and results. |
| Accessibility | Keyboard use, focus order, accessible names, contrast and error announcements. | Checklist and any automated scan results. |

## 4. Test plan: accept and complete a secret timed mission

**Objective:** Verify the R04/R05 lifecycle from acceptance through evidence submission and final result, focusing on the risk that hidden objectives or deadlines can be bypassed.  
**Test level:** Unit tests for domain rules; API integration tests for authorization/persistence; a manual end-to-end demonstration for the current SRS stage.  
**Preconditions:** Isolated test data; fixed/injectable clock; one published secret timed mission with required objectives; participant account; database reset between cases.  
**Entry criteria:** Acceptance, progress and evidence behavior implemented behind testable domain methods.  
**Exit criteria:** All planned boundary and authorization cases pass; no hidden objectives appear before acceptance; no completion succeeds at or after the authoritative deadline; failures are linked to defects.  
**Not in scope:** Physical GPS validation; live map-provider availability; unassigned package behaviors.

### Unit-method selection (planned)

Use Vitest (xUnit-family) for unit and API tests and Playwright for the Appendix B E2E suite; inject a fixed `Clock` for all time-dependent tests. Each selected method is non-trivial and takes at least two parameters, as required by Appendix C.

| Method under test | Parameters | Key partitions / boundaries |
|---|---|---|
| `ScoreCalculator.calculate(verifiedCount, outcome, remainingMs, totalMs)` | Verified count; outcome; remaining and total time. | 0/partial/all verified; completed vs abandoned vs expired; standard vs secret timed; remaining = 0, = total, fractional (floor). SRS example 4 obj / 5 of 20 min left → 67. |
| `EligibilityPolicy.canAccept(mission, user, stats)` | Mission; user; user's instance statistics. | Draft/published/withdrawn; creator active/inactive; own mission; active/completed/abandoned/expired prior instance; conditions met/not met/not acknowledged; 9 vs 10 active instances. |
| `ProofValidator.validate(requirement, proof, usedHashes)` | Proof requirement; supplied note/image; hashes already used in the instance. | none/text/image/text_or_image × absent/note/image/both; note length 0, 1, 500, 501; note of only symbols/whitespace; image 5 MB vs 5 MB + 1 byte; PNG renamed .jpg; corrupt image; duplicate note/image. |
| `MissionInstance.expireIfOverdue(now)` / deadline check | Instance state and deadline; server time. | Active timed at `deadline − 1 ms`, `= deadline`, `+ 1 ms`; standard instance (never expires); completed/abandoned (never overwritten). |
| `computeDeadline(startedAt, durationMinutes)` | Start instant; duration. | 4, 5, 1440, 1441 minutes; null for standard; non-integer. |

For the early submission, implement and test at least two of the methods (recommended: `ScoreCalculator.calculate` and `ProofValidator.validate`). For the final INGSW document, cover four. Confirm signatures and method names against the eventual implementation.

### Test design methodology

- **Equivalence partitioning:** partition mission states (published, draft, withdrawn), participant eligibility, participation states (active, completed, abandoned, expired) and evidence (valid, absent, invalid, duplicate). Select representatives from each class.
- **Boundary-value analysis:** test deadline at `t < deadline`, `t = deadline`, and `t > deadline`; duration at permitted minimum/maximum and immediately outside them; empty and maximum-length fields. Limits come from R02.1 and R05.2: duration 5–1440 minutes, title 3–80, presentation 20–600, objective 5–300 characters, 1–10 objectives, note 1–500 characters, image ≤5 MB.
- **Structural coverage:** target 100% statement and branch coverage for the small pure domain methods where practical. State the measured percentage, excluded branches and tool-generated evidence in the final report; do not treat line coverage alone as proof of requirement correctness.
- **Regression:** retain tests for every fixed defect and run the suite after domain or authorization changes.

## 5. Core test cases

| ID | Scenario | Setup / input | Expected result |
|---|---|---|---|
| T-01 | Browse public missions | Seed two published public missions and one draft. | Public results include the published missions and omit the draft. |
| T-02 | Search missions | Search for a word present only in a title, then a word present only in an objective description. | First mission matches; objective-only word matches nothing (R03.2). |
| T-03 | Filter by mode and status | Seed standard and secret timed missions; viewer with one active and one completed instance. | Mode filter works; statuses are Already Active / Completed / Available; withdrawn only with the Withdrawn filter (R03.3). |
| T-04 | Secret mission preview | Request a published secret timed mission before acceptance. | Summary is shown but hidden objectives are absent from the response. |
| T-05 | Create valid mission | Creator submits required fields and objectives. | Draft is created and belongs to the authenticated creator. |
| T-06 | Create invalid mission | Omit required title or objective. | Validation error identifies the invalid field; no mission is persisted. |
| T-07 | Act on another user's mission | User B publishes User A's published mission, then reads A's draft. | 403 for the published mission; 404 for the draft; no state change (R02.6). |
| T-08 | Accept eligible standard mission | Eligible participant accepts a published standard mission. | One active instance, no deadline, all objectives visible, acceptance count +1, notifications to creator and participant. |
| T-09 | Accept secret timed mission | Duration 10 minutes; fixed clock at `t0`; request body contains a fake `deadline_at`. | `started_at = t0`, `deadline_at = t0 + 600 s`; client value ignored; only objective 1 returned. |
| T-10 | Hidden objective before acceptance | Request mission details before reveal event. | Hidden objective text is absent from response and client-visible data. |
| T-11 | Progressive unlocking | Verify objective 1 of a secret timed instance. | Objective 2 becomes visible; objective 3 still hidden; submitting objective 3 is refused. |
| T-12 | Concurrent / repeated acceptance | Send 5 parallel accept requests, then one retry. | Exactly one active instance; acceptance count +1; retry returns the same instance and deadline (R04.3). |
| T-13 | Completion just before deadline | Submit valid completion at `deadlineAt - 1 ms`. | Completion is accepted if all other conditions are met. |
| T-14 | Completion at deadline | Submit at exactly `deadlineAt`. | Refused; instance recorded as expired (`server_now >= deadline_at`, R04.5). |
| T-15 | Completion after deadline | Submit at `deadlineAt + 1 ms`. | Server rejects completion and returns expired state. |
| T-16 | Client clock manipulation | Change browser clock while server time remains fixed. | Deadline and eligibility do not change. |
| T-17 | Participant edits another instance | Participant A updates participant B's participation ID. | Server returns forbidden and no record changes. |
| T-18 | Expiry by read and by job | Read an overdue instance; separately, let the job run with no request. | Read returns expired; job expires it within 30 s; completed/abandoned instances are untouched; standard instances never expire. |
| T-19 | Withdrawal with active instances | Withdraw a mission with one active instance. | New acceptances refused; active instance continues and can complete; participant notified (R02.7, A-11). |
| T-20 | Mobile layout and keyboard | Use narrow viewport and keyboard-only navigation. | Main actions remain reachable, labeled, focused visibly and do not require hover. |
| T-21 | Profile privacy | User A requests or edits User B's private profile fields. | Server denies access; no private field is disclosed or changed. |
| T-22 | Notification persistence and live display | Trigger an acceptance/state/proof event while recipient is online, then reload and sign in later. | Notification appears without manual refresh and remains in the recipient's history. |
| T-23 | Mission score computation | Completed standard (3 obj), completed timed (SRS example), abandoned with 2 verified, expired with 1 verified. | 50; 67; 20; 10. Scores unchanged after any later request (R05.7, DR-6). |
| T-24 | Interactive map and list consistency | Seed georeferenced published missions and use the map/list view. | Mission markers correspond to visible mission cards; selecting either opens the same mission details; attribution visible; tile failure shows a notice and the list (R03.5). |
| T-25 | Edit after first acceptance | Accept a published mission, then the creator edits it; also race edit vs accept. | Edit refused with 409; under the race, either the edit commits before acceptance or it is refused (R02.3–R02.4). |
| T-26 | Registration and login rules | Username of 2/3/20/21 chars; weak password; 5 wrong passwords in 15 min. | Boundaries enforced; generic login error; 6th attempt blocked for 15 min (R01.1, R01.3). |
| T-27 | Admin authorization | Call an admin route anonymously, as a user, as admin; admin deactivates self. | 401, 403, 200; self-deactivation refused; deactivated user's sessions invalidated (R01.5, R01.7). |
| T-28 | Proof privacy and duplicates | Creator requests a participant's proof; participant reuses the same image for two objectives. | Creator sees only aggregate counts; duplicate refused with a reason (R05.3, R05.8). |
| T-29 | Notifications fallback | Block the SSE stream, trigger an event, then reconnect. | Polling retrieves it within 15 s; after reconnection missed notifications are replayed; unread count correct (R06.5, R06.6). |

## 6. Equivalence classes and boundary values

### Timed mission duration

Valid range 5–1440 minutes (R02.1). Classes: missing for secret timed (invalid); present for standard (invalid); non-integer; ≤0; 4 (just below); 5 (minimum); 60 (interior); 1440 (maximum); 1441 (just above). For deadline comparisons test `deadline − 1 ms` (allowed), `deadline` (expired) and `deadline + 1 ms` (expired).

### Mission visibility and eligibility

Classes: published; draft; withdrawn; creator active/deactivated; authenticated/anonymous; owner/non-owner; eligible/ineligible; viewer with active/completed/abandoned/expired prior instance. Verify both response content and state-changing operations.

### Mission form fields

For each required text field, test empty, whitespace-only, minimum valid length, typical valid value, maximum valid length and over-limit input. Limits are listed in R02.1, R01.1 and R05.2.

## 7. Test data and environment

Use isolated test accounts, seeded missions with fixed states, deterministic clock injection for timer tests and a disposable database. Never use real personal evidence or production credentials. Tests should clean up or reset their data and should not depend on a live map provider for core mission lifecycle assertions.

## 8. Evaluation criteria

The project is ready for demonstration when each approved must-have requirement has at least one linked test or documented manual verification; authorization and timer boundary cases pass; critical UI flows work on desktop and mobile; known limitations are documented; and the evidence refers to the exact tested revision. Report defects by severity and distinguish implemented, tested, deferred and unverified features.

## 9. Requirement traceability

Populate this table with evidence after implementation. For group 2627_019's requested solo early route, R01–R06 are the applicable scope, subject to the brief's prior-authorization requirement for individual work; optional packages are out of scope.

| Professor ID | Approved requirement summary | Design section | Test ID(s) | Status / evidence |
|---|---|---|---|---|
| R01 | Account, login, profile, administration | System Design §5, §8 | T-21, T-26, T-27 | Automated API tests pass (`backend/tests/api/auth.test.js`, 11 tests, including 400/413 body errors and literal `%`/`_` in admin search); UI checked manually |
| R02 | Create, edit, publish, withdraw missions | Software Design §3–4 | T-05–T-07, T-19, T-25 | Automated: T-05, T-06, T-07, T-19, T-25 pass (`tests/api/missions.test.js`) and `Mission` unit tests (`tests/unit/Mission.test.js`, 11 tests); T-25 race not yet tested |
| R03 | Explore, search, filter, map | System Design §5 | T-01–T-04, T-10, T-24 | Automated: T-01–T-04, pagination (including a page past the end), R03.5 map bbox, R03.6 pass; T-10, T-24 and map tile failure not yet tested |
| R04 | Acceptance and timed missions | Software Design §4–5 | T-08, T-09, T-12–T-16, T-18 | Planned; unverified |
| R05 | Progress, proof, completion, scoring | Software Design §5 | T-11, T-13, T-17, T-23, T-28 | Planned; unverified |
| R06 | Personal area and notifications | System Design §3, §5 | T-22, T-29 | Planned; unverified |
| R07–R21 | Out of scope for the solo early route | N/A | None | Out of scope |
| Appendix C | SRS, system design, software design/process artifacts, test plan and unit tests | Chapters 1–4 of final PDF | Method table above | Deliverable plan; source artifacts still required |

The selected route is **Integrated Project (TECWEB + INGSW), 1-student early delivery**; therefore both Appendix C's unit-testing requirements and Appendix B's requirement of at least 10 automated, non-duplicative E2E tests apply cumulatively.

