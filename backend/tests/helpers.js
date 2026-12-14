import request from "supertest";
import { createApp } from "../src/app.js";
import { pool } from "../src/db/pool.js";

export const app = createApp();
export { pool };

let counter = 0;
// A unique name per call, so tests never collide with each other or old runs.
export const unique = (prefix) => `${prefix}${Date.now() % 1e6}${counter++}`.slice(0, 20);

// Registers a new user. Returns a supertest "agent", which keeps the session
// cookie like a browser does, plus the user's data and password.
export async function newUser({ admin = false } = {}) {
  const agent = request.agent(app);
  const username = unique("u");
  const password = "Test-pass-1";
  const res = await agent.post("/api/auth/register")
    .send({ username, email: `${username}@test.local`, password });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  if (admin) await pool.query("UPDATE app_user SET role = 'ADMIN' WHERE id = $1", [res.body.user.id]);
  return { agent, user: res.body.user, password };
}

export async function firstCategoryId() {
  const { rows } = await pool.query("SELECT id FROM category WHERE active ORDER BY name LIMIT 1");
  return rows[0].id;
}

export async function missionInput(overrides = {}) {
  return {
    title: unique("Mission "),
    presentation: "A presentation that is long enough to be valid.",
    category_id: await firstCategoryId(),
    mode: "standard",
    objectives: [{ description: "Visit the square", proof_requirement: "none" }],
    ...overrides,
  };
}

// Simulates an acceptance until participation exists (Day 6): an active
// instance for `userId` and acceptance_count + 1.
export async function fakeAcceptance(missionId, userId) {
  await pool.query("UPDATE mission SET acceptance_count = acceptance_count + 1 WHERE id = $1", [missionId]);
  await pool.query("INSERT INTO mission_instance (mission_id, user_id, state) VALUES ($1, $2, 'active')", [missionId, userId]);
}
