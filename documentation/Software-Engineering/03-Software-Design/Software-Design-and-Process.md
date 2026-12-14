# Chapter: Software Design and Development Process

## 1. Scope and evidence boundary

This chapter gives a proposed design and a practical development process for SideQuest. It implements the submitted SRS (`../01-SRS/SRS.md`). The inspected repository currently contains an Express 5 server with `/api/health` only. No mission domain classes, frontend implementation, database, automated test suite or report of a team workflow was present. The diagrams below communicate intended design; they are not implementation claims. Appendix C requires OO analysis/design, UML/CASE artifacts, containerization, version-control evidence, and a backend code-quality report from SonarQube or an equivalent tool.

## 2. Design principles

1. Keep domain rules separate from HTTP request handling.
2. Treat server validation and authorization as authoritative.
3. Model a mission definition separately from a participant's mission instance.
4. Make state transitions explicit and reject invalid transitions.
5. Keep UI behavior responsive and accessible; present errors next to the relevant action.
6. Prefer small, reviewable changes with traceable requirements and verification evidence.

## 3. Class / responsibility model

Names follow the SRS glossary (mission instance, objective, proof). Domain classes have no Express or database imports; services receive repositories and a `Clock` through their constructors so tests can inject a fixed time.

```plantuml
@startuml
enum MissionMode { STANDARD\nSECRET_TIMED }
enum MissionStatus { DRAFT\nPUBLISHED\nWITHDRAWN }
enum InstanceState { ACTIVE\nCOMPLETED\nABANDONED\nEXPIRED }
enum ProofRequirement { NONE\nTEXT\nIMAGE\nTEXT_OR_IMAGE }
class User {
  id; username; role; active; createdAt
  isAdmin()
}
class Mission {
  id; title; presentation; mode; status
  durationMinutes; conditions; acceptanceCount
  isLocked()
  publish()
  withdraw()
  assertEditable()
  publicSummary()
}
class Objective {
  position; description; proofRequirement
}
class MissionInstance {
  id; state; startedAt; deadlineAt; score
  isOverdue(now)
  expireIfOverdue(now)
  unlockedObjectives()
  verifyObjective(objectiveId, proof, now)
  abandon(now)
}
class ProofValidator {
  validate(requirement, proof, usedHashes)
}
class ScoreCalculator {
  calculate(verifiedCount, outcome, remainingMs, totalMs)
}
class EligibilityPolicy {
  canAccept(mission, user, stats)
}
class Notification { id; type; payload; createdAt; readAt }
class MissionService { create(); update(); publish(); withdraw(); preview() }
class ParticipationService { accept(); completeObjective(); abandon(); expireOverdue() }
class NotificationService { record(); stream(); markRead() }
interface Clock { now() }
User "1" --> "0..*" Mission : creates
Mission "1" *-- "1..10" Objective
User "1" --> "0..*" MissionInstance
Mission "1" --> "0..*" MissionInstance
MissionInstance ..> ProofValidator
MissionInstance ..> ScoreCalculator
ParticipationService ..> EligibilityPolicy
ParticipationService ..> MissionInstance
ParticipationService ..> NotificationService
ParticipationService ..> Clock
MissionService ..> Mission
NotificationService ..> Notification
@enduml
```

### CRC cards

| Class | Responsibilities | Collaborators |
|---|---|---|
| `Mission` | Field rules of R02.1; lifecycle draft → published → withdrawn; refuse edits once `acceptanceCount > 0`; produce the public summary without secret objective descriptions. | `Objective`, `MissionService` |
| `Objective` | Ordered step with description and proof requirement. | `Mission`, `ProofValidator` |
| `User` | Identity, role, active flag, account age. | `EligibilityPolicy`, auth module |
| `MissionInstance` | One attempt: state, server times, unlocked objectives, verified objectives; terminal states immutable; lazy expiry. | `ProofValidator`, `ScoreCalculator`, `Clock` |
| `ProofValidator` | Automatic R05.2–R05.3 checks: required types present, note 1–500 chars with letters/digits, image ≤5 MB in an allowed format by content and decodable, no duplicate within the instance. | `MissionInstance` |
| `ScoreCalculator` | R05.7: 10 per verified objective; +20 on completion; + floor(30 × remaining/total) for completed secret timed missions. | `MissionInstance` |
| `EligibilityPolicy` | R04.1: published, creator active, not own mission, no active/completed instance, conditions met and acknowledged, fewer than 10 active instances. | `ParticipationService` |
| `MissionService` | Coordinate create/edit/publish/withdraw/delete/preview with ownership checks and row locking. | Repositories, `NotificationService` |
| `ParticipationService` | Atomic, idempotent acceptance; objective completion; abandonment; scheduled expiry and five-minute warnings. | Repositories, `Clock`, `NotificationService` |
| `NotificationService` | Store notifications inside the caller's transaction, publish to SSE subscribers after commit, history and read state. | Repositories, SSE hub |

### Modularity, extensibility and reuse rationale

Keep domain entities and application services independent from Express route handlers so a rule can be reused by HTTP requests, background notification delivery and unit tests. Put persistence behind repository interfaces so a database can change without rewriting mission lifecycle rules. Keep mission-mode and evidence policies explicit so additional modes or proof types can be added without exposing secret objectives or bypassing authorization. Share validation and authorization policies across API routes rather than reimplementing them in each screen. These are design goals to verify against the final code, not claims about the current server.

## 4. Acceptance sequence

```plantuml
@startuml
actor Participant as P
participant "Browser client" as UI
participant "Express API" as API
participant "Participation service" as S
database "PostgreSQL" as DB
P -> UI: Select Accept mission
UI -> API: POST /api/missions/{id}/accept
API -> API: Authenticate and validate
API -> S: accept(missionId, userId)
S -> DB: BEGIN; lock mission row (FOR UPDATE)
S -> DB: Existing active instance?
alt active instance exists (retry / double click)
  DB --> S: Existing instance
  S --> API: Existing instance (no new countdown)
else none
  S -> S: EligibilityPolicy.canAccept()
  S -> DB: Insert instance (started_at = now(), deadline_at)
  S -> DB: acceptance_count + 1
  S -> DB: Insert notifications (participant, creator)
  S -> DB: COMMIT
  S --> API: New instance + objective 1, server_now, deadline_at
end
API --> UI: 201 / 200 response
UI --> P: Show objective 1 and server-derived countdown
@enduml
```

### Mission creation and publication sequence

```plantuml
@startuml
actor Creator
participant "Browser client" as UI
participant "Express API" as API
participant "Mission service" as MS
database "PostgreSQL" as DB
Creator -> UI: Enter mission and objectives
UI -> API: POST /api/missions
API -> API: Authenticate and validate request shape
API -> MS: createMission(data, creator)
MS -> MS: Validate fields and domain constraints
MS -> DB: Store draft and objectives
DB --> MS: Draft identifier
MS --> API: Draft
API --> UI: 201 draft response
Creator -> UI: Preview and publish
UI -> API: POST /api/missions/{id}/publish
API -> MS: publishMission(id, creator)
MS -> DB: Verify ownership, valid data, active category, ≥1 objective; persist published state
DB --> MS: Published mission
MS --> API: Published mission
API --> UI: 200 publication result
@enduml
```

### Progress and completion sequence

```plantuml
@startuml
actor Participant
participant "Browser client" as UI
participant "Express API" as API
participant "Participation service" as PS
participant "Notification service" as NS
database "PostgreSQL" as DB
Participant -> UI: Submit objective progress and evidence
UI -> API: POST /api/instances/{id}/objectives/{oid}/complete
API -> API: Authenticate and authorize owner
API -> PS: completeObjective(instance, objective, proof)
PS -> DB: Load instance, objectives and prior evidence
DB --> PS: Current state
PS -> PS: Lazy expiry; check active, before deadline, objective unlocked
PS -> PS: ProofValidator.validate()
PS -> PS: All verified? -> completed + ScoreCalculator
PS -> DB: Persist progress and outcome atomically
DB --> PS: Updated state
PS -> NS: notify(event, participant)
NS -> DB: Persist notification
NS --> UI: SSE event after commit (polling fallback 15 s)
PS --> API: Updated participation
API --> UI: 200 updated state
UI --> Participant: Show result and notification
@enduml
```

## 5. Mission instance state model

```plantuml
@startuml
[*] --> Active : accept [server sets started_at, deadline_at]
Active --> Active : objective verified\n(secret timed: next objective unlocked)
Active --> Completed : all objectives verified
Active --> Abandoned : participant abandons (after confirmation)
Active --> Expired : [secret timed only] server_now >= deadline_at
Completed --> [*]
Abandoned --> [*]
Expired --> [*]
@enduml
```

This matches Figure 3 of the SRS: there is one non-terminal state, `active`. Expiry is recorded lazily on the next read or write and by the background job every ≤30 s (R04.5). Standard instances cannot expire (A-10).

### Mission score computation (R05.7)

`ScoreCalculator.calculate(verifiedCount, outcome, remainingMs, totalMs)`:

- every verified objective: +10;
- outcome `completed`: +20;
- outcome `completed` and mode secret timed: + `floor(30 × remainingMs / totalMs)`, using server time at completion;
- outcome `abandoned` or `expired`: objective points only.

Example from the SRS: 4 objectives, 20-minute mission, 5 minutes left → 40 + 20 + 7 = 67. The final score is stored and never recalculated (DR-6).

## 6. Error and validation handling

Validate request shape at the API boundary, then enforce domain rules in services. Return stable error codes such as `VALIDATION_ERROR` (422), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `INVALID_CREDENTIALS` (401, also used while locked out), `ACCOUNT_DEACTIVATED` (403), `USERNAME_TAKEN`, `EMAIL_TAKEN`, `CATEGORY_EXISTS` and `CANNOT_DEACTIVATE_SELF` (409), `MISSION_LOCKED`, `MISSION_WITHDRAWN`, `MISSION_NOT_DRAFT`, `INVALID_TRANSITION`, `CATEGORY_INACTIVE`, `NO_OBJECTIVES`, `MISSION_UNAVAILABLE`, `CONDITIONS_NOT_MET`, `ACTIVE_LIMIT_REACHED`, `ALREADY_COMPLETED`, `INSTANCE_EXPIRED`, `INSTANCE_TERMINAL`, `OBJECTIVE_LOCKED`, `PROOF_REJECTED` (409/422 as appropriate). Keep explanatory text user-safe and avoid exposing internal exceptions. The client should preserve entered form values when a recoverable validation error occurs.

## 7. Development process proposal

Use short vertical slices, each connecting a requirement to an observable behavior:

1. Confirm source requirements and update traceability.
2. Define acceptance criteria and domain transitions before implementation.
3. Implement one slice, such as public mission browsing, with server validation.
4. Add automated unit tests for domain rules and API tests for authorization.
5. Review accessibility and responsive behavior for the slice.
6. Record evidence and known limitations in the documentation.

### Version control and review

Use small descriptive commits on the project branch or short-lived feature branches if the workflow permits. Keep generated files, dependency folders and credentials out of commits. Before committing, review the changed-file list and diff; do not include unrelated work. The final document must include actual versioning evidence, such as commit/contributor counts, commit frequency, pull requests and branching strategy where used. The repository currently shows untracked project files; no statistics or workflow practices are claimed by this chapter until collected.

### Code quality checklist

- Functions have one clear responsibility and meaningful names.
- Authorization is checked at the server boundary for every protected operation.
- State changes are validated and persisted atomically where necessary.
- Inputs are validated; errors are consistent and actionable.
- Hidden content is excluded from unauthorized responses.
- Tests cover normal, boundary, invalid and unauthorized cases.
- Secrets and personal data are not written to source control or logs.
- Documentation diagrams match the implemented behavior before final submission.

## 8. Code quality and process evidence

Run SonarQube or an equivalent static analysis tool on the back-end, retain the generated report and briefly analyze major findings. Record the analyzed revision, tool/version, quality findings, severity and any accepted limitations. No report has been generated yet. For containerization, prepare Dockerfile(s) and an orchestration configuration such as Docker Compose, then document repeatable startup and shutdown. Do not claim that the present repository is containerized.

## 9. Design decisions

Mission fields, proof types, authentication, map provider, notification channel, participation uniqueness, retry policy and withdrawal effects are fixed by the SRS (R01–R06, A-1–A-13). Timed missions cannot be paused or extended. Still to confirm: TypeScript, PostgreSQL and React (System Design §4). Keep PlantUML sources and rendered UML diagrams as CASE artifacts and check that every diagram matches the delivered code. R07–R21 are out of scope for this early solo route.

## 10. Project retrospective (complete after implementation)

Do not pre-fill retrospective claims. In the final presentation, record actual project evidence under these prompts:

- Which requirement or design decision changed, and what evidence caused the change?
- What was the most significant technical or coordination difficulty?
- Which alternative was considered and why was the final approach chosen?
- What defect or test finding changed the design?
- What would the team do differently in a subsequent iteration?

