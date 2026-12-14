import { describe, expect, it } from "vitest";
import request from "supertest";
import { app, newUser, unique } from "../helpers.js";

describe("accounts (R01.1–R01.3)", () => {
  it("rejects a weak password with one message per broken rule", async () => {
    const res = await request(app).post("/api/auth/register")
      .send({ username: unique("w"), email: "w@test.local", password: "short" });
    expect(res.status).toBe(422);
    const fields = res.body.error.details.fields.map((f) => f.field);
    expect(fields).toContain("password");
  });

  it("registers, keeps the session, and logs out on the server", async () => {
    const { agent, user } = await newUser();
    expect((await agent.get("/api/me")).body.user.username).toBe(user.username);
    expect((await agent.post("/api/auth/logout")).status).toBe(204);
    expect((await agent.get("/api/me")).status).toBe(401);
  });

  it("treats usernames case-insensitively", async () => {
    const { user } = await newUser();
    const res = await request(app).post("/api/auth/register")
      .send({ username: user.username.toUpperCase(), email: `${unique("x")}@test.local`, password: "Test-pass-1" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("USERNAME_TAKEN");
  });

  it("never stores the password itself, only an Argon2id hash", async () => {
    const { user, password } = await newUser();
    const { pool } = await import("../helpers.js");
    const { rows } = await pool.query("SELECT password_hash FROM app_user WHERE id = $1", [user.id]);
    expect(rows[0].password_hash.startsWith("$argon2id$")).toBe(true);
    expect(rows[0].password_hash).not.toContain(password);
  });

  it("gives the same answer for unknown users and wrong passwords", async () => {
    const { user } = await newUser();
    const unknown = await request(app).post("/api/auth/login").send({ login: unique("nobody"), password: "x" });
    const wrong = await request(app).post("/api/auth/login").send({ login: user.username, password: "x" });
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it("blocks login after 5 failures, even with the right password", async () => {
    const { user, password } = await newUser();
    for (let i = 0; i < 5; i++) {
      await request(app).post("/api/auth/login").send({ login: user.username, password: "Wrong-pass-1" });
    }
    const res = await request(app).post("/api/auth/login").send({ login: user.username, password });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });
});

describe("administration (R01.5, R01.7)", () => {
  it("answers 401 without login and 403 for normal users", async () => {
    expect((await request(app).get("/api/admin/users")).status).toBe(401);
    const { agent } = await newUser();
    expect((await agent.get("/api/admin/users")).status).toBe(403);
  });

  it("refuses to let an admin deactivate themselves", async () => {
    const { agent, user } = await newUser({ admin: true });
    const res = await agent.patch(`/api/admin/users/${user.id}`).send({ active: false });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CANNOT_DEACTIVATE_SELF");
  });

  it("ends a user's sessions when they are deactivated", async () => {
    const admin = await newUser({ admin: true });
    const target = await newUser();
    await admin.agent.patch(`/api/admin/users/${target.user.id}`).send({ active: false });
    expect((await target.agent.get("/api/me")).status).toBe(401);
  });

  it("treats % and _ in the user search as plain text, not wildcards", async () => {
    const admin = await newUser({ admin: true });
    await newUser();
    const percent = await admin.agent.get("/api/admin/users").query({ q: "%" });
    expect(percent.body.users).toEqual([]);
    const underscore = await admin.agent.get("/api/admin/users").query({ q: "_" });
    expect(underscore.body.users.every((u) => u.username.includes("_") || u.email.includes("_"))).toBe(true);
  });
});

describe("HTTP errors", () => {
  it("answers a malformed or oversized body with 400/413, never 500", async () => {
    const malformed = await request(app).post("/api/auth/login")
      .set("Content-Type", "application/json").send("{not json");
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe("BAD_JSON");

    const oversized = await request(app).post("/api/auth/login")
      .send({ login: "x", password: "y".repeat(120 * 1024) });
    expect(oversized.status).toBe(413);
    expect(oversized.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });
});
