import { DomainError } from "./errors.js";

// A mission and its lifecycle rules (R02, DR-1):
//   draft → published → withdrawn      (withdrawal is irreversible)
// Pure JavaScript: no database, no HTTP. The service loads a Mission, asks it
// whether an action is allowed, and saves the result.
export class Mission {
  constructor(props) {
    Object.assign(this, props);
  }

  // Builds a Mission from a database row (snake_case) and its objective rows.
  static fromRow(row, objectiveRows = []) {
    return new Mission({
      id: row.id,
      creatorId: row.creator_id,
      title: row.title,
      presentation: row.presentation,
      mode: row.mode,
      durationMinutes: row.duration_minutes,
      latitude: row.latitude,
      longitude: row.longitude,
      conditions: {
        minCompletedMissions: row.min_completed_missions,
        minAccountAgeDays: row.min_account_age_days,
        note: row.conditions_note,
      },
      status: row.status,
      acceptanceCount: row.acceptance_count,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      category: { id: row.category_id, name: row.category_name, active: row.category_active },
      creator: {
        username: row.creator_username,
        displayName: row.creator_display_name,
        active: row.creator_active,
      },
      objectives: objectiveRows.map((o) => ({
        id: o.id,
        position: o.position,
        description: o.description,
        proofRequirement: o.proof_requirement,
      })),
    });
  }

  isSecret() {
    return this.mode === "secret_timed";
  }

  // R02.3: after the first acceptance, no content can change.
  isLocked() {
    return this.acceptanceCount > 0;
  }

  assertEditable() {
    if (this.status === "withdrawn") {
      throw new DomainError("MISSION_WITHDRAWN", "A withdrawn mission cannot be edited");
    }
    if (this.isLocked()) {
      throw new DomainError("MISSION_LOCKED", "This mission has been accepted, so it can no longer be edited");
    }
  }

  // R02.2: only drafts can be deleted.
  assertDeletable() {
    if (this.status !== "draft") {
      throw new DomainError("MISSION_NOT_DRAFT", "Only drafts can be deleted; withdraw a published mission instead");
    }
  }

  // R02.2: publishing needs a draft, an active category and an objective.
  publish() {
    if (this.status !== "draft") {
      throw new DomainError("INVALID_TRANSITION", `A ${this.status} mission cannot be published`);
    }
    if (!this.category.active) {
      throw new DomainError("CATEGORY_INACTIVE", "The category has been deactivated; choose another one first");
    }
    if (this.objectives.length === 0) {
      throw new DomainError("NO_OBJECTIVES", "A mission needs at least one objective");
    }
    this.status = "published";
  }

  // R02.2, R02.7: only published missions can be withdrawn, and only once.
  withdraw() {
    if (this.status !== "published") {
      throw new DomainError("INVALID_TRANSITION", `A ${this.status} mission cannot be withdrawn`);
    }
    this.status = "withdrawn";
  }

  // R03.4 and the secret preview rule: what anyone may see. For a secret
  // timed mission the objectives are left out completely (not even their
  // proof type): only how many there are.
  publicSummary() {
    return {
      id: this.id,
      title: this.title,
      presentation: this.presentation,
      category: { id: this.category.id, name: this.category.name },
      mode: this.mode,
      duration_minutes: this.durationMinutes,
      location: this.latitude === null ? null : { latitude: this.latitude, longitude: this.longitude },
      conditions: {
        min_completed_missions: this.conditions.minCompletedMissions,
        min_account_age_days: this.conditions.minAccountAgeDays,
        note: this.conditions.note,
      },
      objective_count: this.objectives.length,
      ...(this.isSecret()
        ? {}
        : {
            objectives: this.objectives.map((o) => ({
              position: o.position,
              description: o.description,
              proof_requirement: o.proofRequirement,
            })),
          }),
      status: this.status,
      creator: { username: this.creator.username, display_name: this.creator.displayName },
      created_at: this.createdAt,
    };
  }

  // What the creator sees: everything, including secret objectives.
  ownerView() {
    return {
      ...this.publicSummary(),
      is_owner: true,
      acceptance_count: this.acceptanceCount,
      locked: this.isLocked(),
      updated_at: this.updatedAt,
      objectives: this.objectives.map((o) => ({
        id: o.id,
        position: o.position,
        description: o.description,
        proof_requirement: o.proofRequirement,
      })),
    };
  }
}
