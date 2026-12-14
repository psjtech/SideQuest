import { describe, expect, it } from "vitest";
import { Mission } from "../../src/domain/Mission.js";
import { DomainError } from "../../src/domain/errors.js";

// Unit tests: the Mission rules alone, no database, no HTTP.
function mission(overrides = {}) {
  return new Mission({
    id: "m1", creatorId: "u1", title: "Test", presentation: "A presentation text", mode: "standard",
    durationMinutes: null, latitude: null, longitude: null,
    conditions: { minCompletedMissions: 0, minAccountAgeDays: 0, note: "" },
    status: "draft", acceptanceCount: 0,
    category: { id: "c1", name: "Puzzle", active: true },
    creator: { username: "alice", displayName: "Alice", active: true },
    objectives: [
      { id: "o1", position: 1, description: "First secret step", proofRequirement: "text" },
      { id: "o2", position: 2, description: "Second secret step", proofRequirement: "image" },
    ],
    ...overrides,
  });
}

const codeOf = (fn) => {
  try { fn(); } catch (e) { expect(e).toBeInstanceOf(DomainError); return e.code; }
  throw new Error("expected a DomainError");
};

describe("Mission.publish (R02.2)", () => {
  it("publishes a valid draft", () => {
    const m = mission();
    m.publish();
    expect(m.status).toBe("published");
  });
  it("refuses a mission that is not a draft", () => {
    expect(codeOf(() => mission({ status: "published" }).publish())).toBe("INVALID_TRANSITION");
    expect(codeOf(() => mission({ status: "withdrawn" }).publish())).toBe("INVALID_TRANSITION");
  });
  it("refuses an inactive category", () => {
    expect(codeOf(() => mission({ category: { id: "c1", name: "Old", active: false } }).publish())).toBe("CATEGORY_INACTIVE");
  });
  it("refuses a mission without objectives", () => {
    expect(codeOf(() => mission({ objectives: [] }).publish())).toBe("NO_OBJECTIVES");
  });
});

describe("Mission.withdraw (R02.2, R02.7)", () => {
  it("withdraws a published mission", () => {
    const m = mission({ status: "published" });
    m.withdraw();
    expect(m.status).toBe("withdrawn");
  });
  it("is irreversible and only for published missions", () => {
    expect(codeOf(() => mission({ status: "withdrawn" }).withdraw())).toBe("INVALID_TRANSITION");
    expect(codeOf(() => mission({ status: "draft" }).withdraw())).toBe("INVALID_TRANSITION");
  });
});

describe("Mission.assertEditable (R02.3)", () => {
  it("allows editing drafts and unaccepted published missions", () => {
    expect(() => mission().assertEditable()).not.toThrow();
    expect(() => mission({ status: "published" }).assertEditable()).not.toThrow();
  });
  it("locks the mission after the first acceptance", () => {
    expect(codeOf(() => mission({ status: "published", acceptanceCount: 1 }).assertEditable())).toBe("MISSION_LOCKED");
  });
  it("refuses editing a withdrawn mission", () => {
    expect(codeOf(() => mission({ status: "withdrawn" }).assertEditable())).toBe("MISSION_WITHDRAWN");
  });
});

describe("Mission.publicSummary (R03.4, secret preview rule)", () => {
  it("omits objectives of a secret timed mission completely", () => {
    const summary = mission({ mode: "secret_timed", durationMinutes: 20 }).publicSummary();
    expect(summary).not.toHaveProperty("objectives");
    expect(summary.objective_count).toBe(2);
    expect(JSON.stringify(summary)).not.toContain("secret step");
  });
  it("shows objectives of a standard mission", () => {
    const summary = mission().publicSummary();
    expect(summary.objectives.map((o) => o.description)).toEqual(["First secret step", "Second secret step"]);
  });
});
