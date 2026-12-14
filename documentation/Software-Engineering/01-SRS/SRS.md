# SideQuest — Software Requirements Specification

> **Baseline.** This Markdown file transcribes the SRS submitted on 4 December 2026
> ([`../SWE_2627_019.pdf`](../SWE_2627_019.pdf)). The PDF is the authoritative submitted version;
> diagrams and mock-ups (Figures 1–6) appear only in the PDF. Any later revision must be recorded
> in the change log at the end of this file, with the reason. The superseded pre-submission draft
> is kept in [`archive/draft-2026-12-02/`](archive/draft-2026-12-02/) and must not be used.

Università degli Studi di Napoli Federico II — Bachelor's Degree in Computer Science (Channel 1) — A.Y. 2026–2027
Group: 2627_019 · Student: Pratham Singh Jamwal
Delivery: Early INGSW intermediate submission — 4 December 2026 · Scope: Common core R01–R06

## 1. Introduction

This document specifies the requirements of SideQuest, a web application where users create, discover and complete short missions involving exploration, photography, culture, puzzles and creative challenges. Missions are standard or secret timed. For secret timed missions, objectives are hidden before acceptance. Acceptance starts a server-controlled countdown; objectives are then revealed progressively as the participant advances.

**Scope.** Group 2627_019 consists of one student and follows the early delivery route described in Sections 5 and 6 of the project brief. Individual participation requires prior instructor approval under Section 2. This specification covers R01–R06; R07–R21 are outside its scope. The reduced scope requires final submission and discussion by 31 March 2027.

This intermediate INGSW submission contains the requirements specification only, as required by Appendix C.7. System and software design, implementation artifacts and testing documentation belong in the final delivery.

**Conventions.** Functional requirements use identifiers Rxx.n, use cases UC-nn, non-functional requirements NFR-n, domain rules DR-n and assumptions A-n. Times are expressed in UTC. Requirements describe intended behaviour, not claims that the system has already been implemented or tested.

## 2. Glossary

- **Mission:** An activity with a title, presentation, category, objectives, optional location, mode and participation conditions.
- **Standard mission:** A mission whose objectives are public and which has no time limit.
- **Secret timed mission:** A mission whose objectives are hidden before acceptance and revealed progressively afterward; a time limit applies.
- **Creator:** The registered user who created a mission.
- **Participant:** A registered user who accepted a mission.
- **Administrator:** A user with the ADMIN role who manages accounts and categories.
- **Mission instance:** One user's attempt at one mission, including state, timestamps, progress, proofs and score.
- **Acceptance count:** The number of instances ever created for a mission; it never decreases.
- **Locked mission:** A mission with at least one acceptance; its content cannot be edited and it can only be withdrawn.
- **Objective:** A step with a description and a proof requirement. Objectives are ordered for secret timed missions.
- **Proof:** An optional or required text note of up to 500 characters and/or an image of up to 5 MB in JPEG, PNG or WebP format, according to the objective's proof requirement.
- **Availability status:** Available, Already Active, Completed or Withdrawn, computed for the viewer. Available does not by itself guarantee that the viewer meets the participation conditions.
- **server_now:** The authoritative current time read from the server clock.
- **started_at:** The timestamp set by the server when an instance is created.
- **deadline_at:** For a secret timed instance, started_at plus the mission duration; it does not change. Standard instances have no deadline.
- **Active and terminal states:** An instance is active until it becomes completed, abandoned or expired. Terminal states do not change.
- **Secret preview rule:** Public responses about secret timed missions do not contain objective descriptions.
- **Notification:** A stored message about an event, delivered without manual page reload and retained in a history.
- **Personal area:** The authenticated user's created missions and participations.

## 3. Target users and personas

- **Luca — Visitor, 45.** Receives a mission link and uses a desktop browser without an account. Needs to understand the mission, including enough preliminary information about a secret timed mission to decide whether to register and participate.
- **Giulia — Participant, 21.** A university student in Naples who uses her phone between lectures. Needs mobile search and maps, a countdown that survives reloads, clear proof and scoring rules, and updated notifications.
- **Marco — Creator, 34.** A tour guide who creates missions about local places. Needs to preview public information, edit missions before the first acceptance, withdraw published missions and consult participation counters.
- **Sara — Administrator, 29.** A community manager using a desktop computer. Needs to search users, activate or deactivate accounts and manage categories through functions protected by server-side authorization.

## 4. Use-case model

Registered User specializes Visitor; Administrator specializes Registered User. Creator and Participant are contextual roles of a Registered User. The server scheduler is internal to SideQuest, not an external actor. (Figures 1–2 in the PDF.)

The UC-23 extension applies when proof is required or voluntarily supplied. The UC-25 extension applies only when all objectives have been verified.

| UC | Name | Actor | Req. |
|---|---|---|---|
| UC-01 | Register account | Visitor | R01 |
| UC-02 | Log in | Visitor | R01 |
| UC-03 | Log out | Registered User | R01 |
| UC-04 | View and edit own profile | Registered User | R01 |
| UC-05 | Change password | Registered User | R01 |
| UC-06 | List users | Administrator | R01 |
| UC-07 | Activate or deactivate account | Administrator | R01 |
| UC-08 | Manage mission categories | Administrator | R01 |
| UC-09 | Create mission draft | Creator | R02 |
| UC-10 | Edit mission | Creator | R02 |
| UC-11 | Preview public summary | Creator | R02 |
| UC-12 | Publish mission | Creator | R02 |
| UC-13 | Withdraw mission | Creator | R02 |
| UC-14 | Delete draft mission | Creator | R02 |
| UC-15 | Browse missions in a list | Visitor | R03 |
| UC-16 | Browse missions on a map | Visitor | R03 |
| UC-17 | Search and filter missions | Visitor | R03 |
| UC-18 | View mission public summary | Visitor | R03 |
| UC-19 | Accept mission | Participant | R04 |
| UC-20 | Resume active mission | Participant | R04, R05 |
| UC-21 | Expire mission instance | Internal timed behaviour supporting participation, not an external actor goal | R04 |
| UC-22 | Mark objective completed | Participant | R05 |
| UC-23 | Submit and verify proof | Participant initiates submission; system performs validation | R05 |
| UC-24 | Abandon mission | Participant | R05 |
| UC-25 | Complete mission | Outcome triggered when all objectives have been verified | R05 |
| UC-26 | View personal area | Registered User | R06 |
| UC-27 | Receive updated notifications | Registered User | R06 |
| UC-28 | Review and mark notifications | Registered User | R06 |

## 5. Functional requirements

### R01 — Account, login, profile and administration

- **R01.1** A visitor can register with a unique username of 3–20 letters, digits or underscores, a unique email address and a password of at least 10 characters containing uppercase and lowercase letters, a digit and a symbol.
- **R01.2** Passwords are stored only as salted hashes using Argon2id.
- **R01.3** A user logs in with a username or email address and password. The server creates a session using an HttpOnly cookie; logout invalidates it on the server. Failed login attempts show a generic error. Five failures within 15 minutes block login to the account for 15 minutes.
- **R01.4** Users can edit only their own display name, bio and preferred area. Email and preferred area are private. Other users can see username, display name and bio.
- **R01.5** An administrator, provisioned by a seed script and never through public registration, can list and search users and activate or deactivate accounts. Deactivated users cannot log in; their sessions are invalidated. An administrator cannot deactivate their own account.
- **R01.6** Administrators can add, rename and deactivate categories, but cannot delete them. Initial categories are Exploration, Photography, Culture, Puzzle and Creative Challenge.
- **R01.7** Every administrator function checks the role on the server: unauthenticated requests receive 401; authenticated non-administrators receive 403.
- **R01.8** An authenticated user can change their own password. The new password follows R01.1 and is stored according to R01.2.

### R02 — Creating, editing and publishing missions

- **R02.1** An authenticated user can create a mission with a title of 3–80 characters, presentation of 20–600 characters, category, 1–10 objectives, optional latitude and longitude, mode and participation conditions. Each objective has a description of 5–300 characters and a proof requirement: none, text, image or text_or_image. Secret timed missions require a duration of 5–1440 minutes; standard missions have no duration. Participation conditions comprise minimum completed missions, minimum account age in days and a note to acknowledge.
- **R02.2** The mission lifecycle is draft → published → withdrawn. Withdrawal is irreversible. A draft can be deleted. Publishing requires valid data, an active category and at least one objective.
- **R02.3** Drafts and published missions with no acceptances can be edited. After the first acceptance, no mission content can be changed; withdrawal remains permitted.
- **R02.4** Editing and acceptance are coordinated atomically so concurrent requests cannot change a mission after its first acceptance.
- **R02.5** Creators can preview a mission's public summary to check that secret objectives remain hidden.
- **R02.6** Only the creator can edit, publish, withdraw or delete a mission. Unauthorized authenticated users receive 403; another user's draft is not disclosed and returns 404.
- **R02.7** Withdrawal stops new acceptances. Active instances continue under their existing rules, and their participants are notified.

### R03 — Exploration, search and map

- **R03.1** Visitors and authenticated users can browse published missions in a paginated list and on an interactive map. The selected map technology is Leaflet with OpenStreetMap data.
- **R03.2** Keyword search examines title and presentation only, never objective descriptions.
- **R03.3** Filters include category, mode and availability status. Status is computed for the viewer in this order: Withdrawn; Already Active if the viewer has an active instance; Completed if the viewer completed the mission; otherwise Available. Withdrawn missions appear only in the list when the Withdrawn filter is selected. Acceptance remains subject to R04.1.
- **R03.4** Public list, search, map and summary responses for secret timed missions exclude objective descriptions. They provide title, presentation, category, location where applicable, time limit, participation conditions, objective count and availability status. Standard missions also show their objectives. Participant-specific responses disclose only the secret objectives already unlocked by that participant.
- **R03.5** The map displays published missions with a location. OpenStreetMap attribution remains visible. If map tiles cannot load, the interface displays a notice and provides the list view with available coordinates.
- **R03.6** Missions belonging to deactivated creators are excluded from public listings.

### R04 — Acceptance and timed missions

- **R04.1** An authenticated user can accept a published mission whose creator is active if the user is not its creator, has no active or completed instance of that mission, meets its participation conditions, acknowledges the conditions and has fewer than 10 active instances.
- **R04.2** Acceptance atomically creates the active instance, sets started_at from server_now, increases the acceptance count and creates the related notifications. For secret timed missions, deadline_at equals started_at plus duration. Standard instances have no deadline.
- **R04.3** For a secret timed mission, acceptance unlocks the first objective for the participant. For a standard mission, all objectives remain visible. Concurrent or repeated acceptance requests create at most one active instance for the user and mission; a retry returns the existing instance rather than starting another countdown.
- **R04.4** The server alone determines deadlines and whether time remains. Reloading, switching devices or changing the client clock cannot change deadline_at. The browser displays remaining time using server-provided time information; its displayed countdown does not authorize actions.
- **R04.5** Only an active secret timed instance can expire. When server_now is at or after deadline_at, an instance read or attempted change first records expiry; the read returns the expired state and the attempted change is refused. A background job also expires overdue active instances at intervals of at most 30 seconds. Completed and abandoned instances are never overwritten as expired.
- **R04.6** A user can retry after abandonment or expiry by creating a new instance, provided the acceptance conditions still hold. A completed mission cannot be accepted again. A user can have at most 10 active instances across missions.

### R05 — Progress, proofs, completion and scoring

- **R05.1** Standard objectives are visible together and can be completed in any order. Secret timed objectives are revealed progressively: objective 1 at acceptance, objective k+1 after objective k is verified.
- **R05.2** Participants mark objectives as completed and supply the required proof. A text note, when supplied, contains 1–500 characters. An image, when supplied, is at most 5 MB and uses JPEG, PNG or WebP. The requirement none permits completion without proof; text requires a note; image requires an image; text_or_image requires at least one. Optional proof is allowed.
- **R05.3** Validation is automatic on the server. The instance must be active and, for secret timed missions, before its deadline; the objective must be available to the participant. Required proof types must be present. Supplied notes must contain letters or digits; supplied images must match an allowed format by content and decode successfully. A supplied note or image cannot duplicate proof already used for another objective of the same instance. Invalid submissions receive an understandable rejection reason and can be retried while the instance remains active. These checks validate submitted evidence, not whether the real-world activity actually occurred; this limitation is adopted for the prototype.
- **R05.4** Demonstration locations and proof submissions may be simulated. Actual travel and GPS verification are not required.
- **R05.5** An instance becomes completed only when all its objectives have been verified. Standard objectives may be verified in any order; secret timed objectives follow the unlocking sequence in R05.1. A participant can abandon an active instance after confirmation. A verified objective contributes to progress and score only once, including when a request is retried.
- **R05.6** Completed, abandoned and expired instances are terminal. Later progress changes are refused and their final score is not recalculated.
- **R05.7** Each verified objective earns 10 points. Completion adds 20 points. A completed secret timed mission also earns floor(30 × remaining time / total time), using server time at completion. Abandoned and expired instances retain only objective points. *Example: four objectives in a 20-minute mission, completed with five minutes remaining, earn 40 + 20 + 7 = 67 points.*
- **R05.8** Only the participant can see their submitted proofs. Creators can see aggregate counts of accepted, active, completed, abandoned and expired instances, not participants' proofs.

### R06 — Personal area and notifications

- **R06.1** The personal area contains My missions and My participations. My missions shows title, lifecycle status, mode, acceptance count and participation counters. My participations shows instance state, completed-objective count and score, plus deadline and remaining time for timed instances. Both lists support status filtering.
- **R06.2** Personal-area and notification responses contain only the authenticated user's authorized data. This restriction does not replace the separately defined public profile and mission views.
- **R06.3** Notifications cover mission acceptance, objective verification or proof rejection, completion, abandonment, expiry and withdrawal. Acceptance notifies creator and participant; withdrawal notifies active participants. Proof results and the five-minute warning are delivered to the participant. Timed missions lasting at least 10 minutes generate a five-minute warning. Creators receive aggregate outcome notifications without private proof content.
- **R06.4** Event notifications are stored persistently with the corresponding event. They never disclose hidden objective descriptions or private proof content to unauthorized users.
- **R06.5** New notifications appear without manual reload through Server-Sent Events. If the stream fails, the browser polls every 15 seconds. After reconnection, missed stored notifications are retrieved.
- **R06.6** Users can review notification history, see the unread count and mark their notifications as read.

## 6. Non-functional requirements

- **NFR-1 Security.** Authentication, authorization and input validation are enforced on the server. Output is escaped, queries are parameterized, uploads are checked by content and stored privately, and credentials are protected. Source archives contain no secrets.
- **NFR-2 Time.** Deadlines are absolute UTC timestamps derived from the server clock. A client clock change or server restart does not extend an instance. An overdue active secret timed instance is recorded as expired on the next access or by the background job, no later than 30 seconds after its deadline. Connected interfaces display the updated state through the mechanisms specified in R06.5. The server rejects late actions even if the client display is stale.
- **NFR-3 Privacy.** Hidden objectives and private profile data are not sent to unauthorized users. Data collection is limited to the information needed for the specified functions.
- **NFR-4 Performance.** At demo scale of 1,000 missions and 50 users, list, search and detail requests have a 95th-percentile response time of at most 500 ms. With a functioning SSE connection, notifications appear within five seconds of being stored. During polling fallback, a newly stored notification is retrieved by the next successful 15-second poll, plus request and rendering time. These are acceptance targets, not measured results.
- **NFR-5 Usability.** Flows work on desktop viewports of at least 1280 px and mobile viewports of at least 360 px without horizontal scrolling. Controls have labels and keyboard access. Destructive or irreversible actions require confirmation.
- **NFR-6 Reliability.** Acceptance, completion and their related event-notification storage are transactional. State transitions preserve terminal states. Map-service failure does not prevent non-map functionality. Persistent accounts, missions, progress, sessions and notifications do not depend exclusively on browser variables.
- **NFR-7 Maintainability and architectural constraints.** Application logic uses an object-oriented language with identifiable responsibilities. Frontend and backend are separate, use appropriate frameworks and communicate through exposed APIs; the backend can run independently. Domain logic is developed within the project rather than delegated entirely to external services. The selected API-documentation format is OpenAPI.
- **NFR-8 Deployment and demonstration.** The application is containerized. The selected startup method is Docker Compose. A seed script provisions demo data: one administrator, three users, five categories and twelve missions around Naples. Demonstrations do not require physical travel or unavailable external services.
- **NFR-9 Compatibility.** The web interface supports the latest two versions of Chrome, Firefox, Safari and Edge available at submission.

The object-oriented, separated-component, persistence and containerization constraints derive from General Section 4 and Appendix C.1 of the project brief. Argon2id, HttpOnly sessions, Leaflet/OpenStreetMap, SSE with polling, OpenAPI and Docker Compose are selected solutions retained from this specification, not technologies individually mandated by the brief. Detailed architectural justification belongs to the final design documentation.

## 7. Domain rules and assumptions

### 7.1 Domain rules

- **DR-1** Mission lifecycle: draft → published → withdrawn. Instance lifecycle: active → completed, abandoned or expired. Expiry applies only to secret timed instances.
- **DR-2** Acceptance count includes all instances ever created, including abandoned and expired attempts. Once the count is at least one, mission content cannot be edited.
- **DR-3** A creator cannot accept their own mission.
- **DR-4** There is at most one active instance and one successful completion for each user–mission pair. A user has at most 10 active instances in total.
- **DR-5** Secret objective descriptions are accessible only to the creator and to participants who have unlocked them.
- **DR-6** Terminal instance states and final scores are immutable.

Mission and instance lifecycles are drawn in Figure 3 of the PDF. The completion transition labelled "last objective verified" occurs when all objectives have been verified, not merely when the last-numbered objective is verified. Standard objectives may be completed in any order.

### 7.2 Assumptions

The client brief intentionally leaves some behaviour unspecified. The following decisions define this project's interpretation; they are not additional functionality packages assigned by the instructors.

- **A-1 Administrator provisioning.** The initial administrator is created through a seed script, not registration or a public API.
- **A-2 Email.** Email verification and password recovery are outside this prototype. Authenticated password changes remain supported by R01.8.
- **A-3 Participation conditions.** Minimum completed missions and account age are checked automatically; the participant acknowledges the accompanying note.
- **A-4 Mission locking.** The first acceptance locks all mission content permanently, even if the attempt later expires or is abandoned.
- **A-5 Withdrawal.** Default browsing shows published missions. Withdrawn missions are visible read-only in the list when the corresponding filter is selected; they cannot be accepted.
- **A-6 Retrying.** Abandoned or expired attempts do not prevent another acceptance if the mission is still eligible. Successful completion prevents further attempts.
- **A-7 Objective disclosure.** Standard objectives are public and may be completed in any order. Secret timed objectives unlock one at a time.
- **A-8 Proof validation.** The server applies the automatic checks in R05.3. No manual or semantic assessment of real-world completion is provided in the prototype.
- **A-9 Scoring.** The project uses the formula in R05.7, including objective points retained after abandonment or expiry.
- **A-10 Standard missions.** Standard instances have neither a duration nor a deadline and cannot expire.
- **A-11 Withdrawal and creator deactivation.** Withdrawal does not stop existing active attempts. Deactivated creators' missions are hidden from public listings and cannot receive new acceptances. Reactivation restores normal visibility subject to mission lifecycle status.
- **A-12 Updated notifications.** SSE is the selected delivery mechanism, with 15-second polling as a fallback and stored history for reconnection.
- **A-13 Demonstration.** Locations and proof submissions may be simulated. The interface language is English. Simulation does not remove server-side validation or authorization requirements.

## 8. Detailed use case — UC-19 Accept a secret timed mission

| Field | Description |
|---|---|
| Goal | Accept a secret timed mission, start its server-controlled countdown and obtain the first objective. |
| Scope and level | SideQuest; user goal. |
| Primary actor | Participant, acting as a Registered User. |
| Stakeholders | The participant needs an authoritative start and deadline. The creator needs secret objectives protected and mission content locked after acceptance. |
| Preconditions | The user is authenticated. The selected mission is published and secret timed; its creator is active. Eligibility is checked again when acceptance is submitted. |
| Trigger | The participant selects Accept mission. |
| Success guarantee | Exactly one active instance exists for this user and mission. Its start and deadline are stored, the acceptance count increases once, objective 1 is unlocked and acceptance notifications are stored. |
| Failure guarantee | If acceptance is rejected before commit, no new instance, acceptance count increment, objective disclosure or countdown results from the request. If the response is lost after commit, the committed instance remains active and a retry retrieves it. |
| Main success scenario | 1. The participant opens the public summary; objective descriptions remain hidden.<br>2. The participant selects Accept mission.<br>3. The system displays the duration, participation conditions and a warning that confirmation starts an unpausable countdown.<br>4. The participant acknowledges the conditions and selects Accept and start.<br>5. The client sends an acceptance request without a client-supplied start time or deadline.<br>6. The server checks authentication, mission publication, creator activation, participation conditions, the user–mission constraints and the total active-instance limit.<br>7. In one transaction, the server creates the active instance, stores started_at and deadline_at, unlocks objective 1, increases the acceptance count and stores the acceptance notifications.<br>8. The server returns the instance, its unlocked objective, server_now and deadline_at.<br>9. The client displays the active mission and the countdown calculated from server-provided information. |
| Extensions | 1a Unauthenticated visitor: offer login or registration, then return to the public summary.<br>3a Cancellation: close the dialog without changing state.<br>6a Mission withdrawn or creator deactivated: refuse acceptance with an understandable message and return to exploration.<br>6b User is the creator: refuse acceptance.<br>6c Participation conditions not met or not acknowledged: identify the unmet conditions; create no instance.<br>6d An active instance already exists, including after a double click or lost response: return that instance with its existing deadline and unlocked objectives; do not increment the acceptance count again.<br>6e Mission already completed or user already has 10 active instances: refuse acceptance.<br>7a Database failure before commit: roll back the transaction and display an error; permit a retry.<br>8a Response lost after commit: the attempt remains active; a retry or the personal area retrieves it without extending the deadline.<br>9a Reload or device change: retrieve the stored deadline and unlocked objectives.<br>9b Client clock manipulation: the server deadline and permission to submit remain unchanged. |
| Special requirements | The acceptance response target is 500 ms under the stated demo conditions. The countdown display target is within one second of server-derived remaining time during normal connectivity. The dialog supports keyboard operation and a 360 px viewport. These are requirements to verify, not completed test results. |

## 9. User-interface mock-ups

See Figures 4–6 in the PDF: **M1** Explore missions, desktop 1280 px (UC-15–UC-17); **M2** Secret timed mission summary with acceptance dialog (UC-19); **M3** Active mission, mobile 360 px (UC-20, UC-22–UC-24). The mock-ups are prototypes, not evidence of implementation.

## Reference

SideQuest — General Rules and Specific Requirements for Web Technologies and Software Engineering (Channel 1), A.Y. 2026–2027. Relevant provisions: General Sections 2, 4–6; Appendix A.1, A.2 and A.8; Appendix C.1, C.2, C.6.1 and C.7.

## Change log (post-submission)

| Date | Change | Reason |
|---|---|---|
| — | None yet. | — |
