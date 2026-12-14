import { describe, expect, it } from "vitest";
import request from "supertest";
import { app, newUser, missionInput, fakeAcceptance, pool, unique } from "../helpers.js";

// Test ids (T-xx) refer to the Testing and Evaluation document.

async function publishedMission(owner, overrides) {
  const created = await owner.agent.post("/api/missions").send(await missionInput(overrides));
  await owner.agent.post(`/api/missions/${created.body.mission.id}/publish`);
  return created.body.mission;
}

describe("creating and managing missions (R02)", () => {
  it("T-05: creates a draft owned by the creator", async () => {
    const alice = await newUser();
    const res = await alice.agent.post("/api/missions").send(await missionInput());
    expect(res.status).toBe(201);
    expect(res.body.mission.status).toBe("draft");
    expect(res.body.mission.is_owner).toBe(true);
  });

  it("T-06: rejects invalid input and stores nothing", async () => {
    const alice = await newUser();
    const title = unique("Invalid ");
    const res = await alice.agent.post("/api/missions").send(await missionInput({ title, objectives: [] }));
    expect(res.status).toBe(422);
    expect(res.body.error.details.fields.map((f) => f.field)).toContain("objectives");
    const { rows } = await pool.query("SELECT 1 FROM mission WHERE title = $1", [title]);
    expect(rows).toHaveLength(0);
  });

  it("requires a duration only for secret timed missions", async () => {
    const alice = await newUser();
    const secret = await alice.agent.post("/api/missions").send(await missionInput({ mode: "secret_timed" }));
    expect(secret.status).toBe(422);
    const standard = await alice.agent.post("/api/missions").send(await missionInput({ duration_minutes: 10 }));
    expect(standard.status).toBe(422);
  });

  it("T-07: another user gets 404 for a draft and 403 for a published mission", async () => {
    const alice = await newUser();
    const bob = await newUser();
    const draft = (await alice.agent.post("/api/missions").send(await missionInput())).body.mission;
    expect((await bob.agent.get(`/api/missions/${draft.id}`)).status).toBe(404);
    expect((await bob.agent.post(`/api/missions/${draft.id}/publish`)).status).toBe(404);

    const published = await publishedMission(alice);
    expect((await bob.agent.post(`/api/missions/${published.id}/withdraw`)).status).toBe(403);
    expect((await bob.agent.patch(`/api/missions/${published.id}`).send(await missionInput())).status).toBe(403);
    const { rows } = await pool.query("SELECT status FROM mission WHERE id = $1", [published.id]);
    expect(rows[0].status).toBe("published");
  });

  it("T-25: refuses edits after the first acceptance", async () => {
    const alice = await newUser();
    const bob = await newUser();
    const mission = await publishedMission(alice);
    expect((await alice.agent.patch(`/api/missions/${mission.id}`).send(await missionInput())).status).toBe(200);
    await fakeAcceptance(mission.id, bob.user.id);
    const res = await alice.agent.patch(`/api/missions/${mission.id}`).send(await missionInput());
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("MISSION_LOCKED");
  });

  it("only deletes drafts, and withdrawal is irreversible", async () => {
    const alice = await newUser();
    const mission = await publishedMission(alice);
    expect((await alice.agent.delete(`/api/missions/${mission.id}`)).status).toBe(409);
    expect((await alice.agent.post(`/api/missions/${mission.id}/withdraw`)).status).toBe(200);
    expect((await alice.agent.post(`/api/missions/${mission.id}/publish`)).status).toBe(409);
  });

  it("T-19: notifies active participants when a mission is withdrawn", async () => {
    const alice = await newUser();
    const bob = await newUser();
    const mission = await publishedMission(alice);
    await fakeAcceptance(mission.id, bob.user.id);
    await alice.agent.post(`/api/missions/${mission.id}/withdraw`);
    const { rows } = await pool.query("SELECT type FROM notification WHERE user_id = $1", [bob.user.id]);
    expect(rows.map((r) => r.type)).toContain("mission_withdrawn");
  });
});

describe("exploring missions (R03)", () => {
  it("T-04: the public summary of a secret mission contains no objective text", async () => {
    const alice = await newUser();
    const mission = await publishedMission(alice, {
      mode: "secret_timed", duration_minutes: 20,
      objectives: [{ description: "HIDDEN-WORD find the door", proof_requirement: "text" }],
    });
    const res = await request(app).get(`/api/missions/${mission.id}`);
    expect(res.status).toBe(200);
    expect(res.body.mission.objective_count).toBe(1);
    expect(JSON.stringify(res.body)).not.toContain("HIDDEN-WORD");
  });

  it("T-01: the public list shows published missions and never drafts", async () => {
    const alice = await newUser();
    const word = unique("Zebra");
    const published = await publishedMission(alice, { title: `${word} published` });
    await alice.agent.post("/api/missions").send(await missionInput({ title: `${word} draft` }));
    const res = await request(app).get("/api/missions").query({ q: word });
    expect(res.body.missions.map((m) => m.id)).toEqual([published.id]);
  });

  it("paginates, and still reports the real total on a page past the end", async () => {
    const alice = await newUser();
    const word = unique("Pager");
    for (let i = 0; i < 3; i++) await publishedMission(alice, { title: `${word} ${i}` });
    const second = await request(app).get("/api/missions").query({ q: word, page_size: 2, page: 2 });
    expect(second.body.missions).toHaveLength(1);
    expect(second.body).toMatchObject({ total: 3, total_pages: 2 });
    const beyond = await request(app).get("/api/missions").query({ q: word, page_size: 2, page: 9 });
    expect(beyond.body.missions).toEqual([]);
    expect(beyond.body).toMatchObject({ total: 3, total_pages: 2 });
  });

  it("T-02: search looks at title and presentation, never objectives", async () => {
    const alice = await newUser();
    const titleWord = unique("Tw");
    const objectiveWord = unique("Ow");
    await publishedMission(alice, {
      title: `About ${titleWord}`,
      objectives: [{ description: `Find ${objectiveWord}`, proof_requirement: "none" }],
    });
    expect((await request(app).get("/api/missions").query({ q: titleWord })).body.total).toBe(1);
    expect((await request(app).get("/api/missions").query({ q: objectiveWord })).body.total).toBe(0);
  });

  it("T-03: computes the viewer's status and shows withdrawn missions only on request", async () => {
    const alice = await newUser();
    const bob = await newUser();
    const word = unique("Status");
    const active = await publishedMission(alice, { title: `${word} active` });
    const withdrawn = await publishedMission(alice, { title: `${word} withdrawn` });
    await alice.agent.post(`/api/missions/${withdrawn.id}/withdraw`);
    await fakeAcceptance(active.id, bob.user.id);

    const list = (await bob.agent.get("/api/missions").query({ q: word })).body.missions;
    expect(list.map((m) => [m.id, m.availability])).toEqual([[active.id, "active"]]);

    const onlyWithdrawn = (await bob.agent.get("/api/missions").query({ q: word, status: "withdrawn" })).body.missions;
    expect(onlyWithdrawn.map((m) => m.id)).toEqual([withdrawn.id]);
  });

  it("R03.6: hides missions of deactivated creators", async () => {
    const alice = await newUser();
    const word = unique("Gone");
    await publishedMission(alice, { title: `${word} mission` });
    await pool.query("UPDATE app_user SET active = false WHERE id = $1", [alice.user.id]);
    expect((await request(app).get("/api/missions").query({ q: word })).body.total).toBe(0);
  });

  it("R03.5: the map returns published missions inside the box", async () => {
    const alice = await newUser();
    const mission = await publishedMission(alice, { latitude: 40.85, longitude: 14.25 });
    const inside = await request(app).get("/api/missions/map").query({ bbox: "14.2,40.8,14.3,40.9" });
    expect(inside.body.missions.map((m) => m.id)).toContain(mission.id);
    const outside = await request(app).get("/api/missions/map").query({ bbox: "0,0,1,1" });
    expect(outside.body.missions.map((m) => m.id)).not.toContain(mission.id);
    for (const bad of ["abc", "1,2,3", "0,200,1,1"]) {
      expect((await request(app).get("/api/missions/map").query({ bbox: bad })).status).toBe(422);
    }
  });
});
