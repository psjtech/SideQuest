import pg from "pg";

// Runs once before all tests: create the test database if needed, bring its
// schema up to date, and empty it so every run starts from the same state.
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://sidequest:sidequest@localhost:5432/sidequest_test";
  const databaseName = new URL(url).pathname.slice(1);
  const maintenanceUrl = new URL(url);
  maintenanceUrl.pathname = "/postgres";

  const client = new pg.Client({ connectionString: maintenanceUrl.toString() });
  await client.connect();
  const { rows } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [databaseName]);
  if (rows.length === 0) await client.query(`CREATE DATABASE "${databaseName}"`);
  await client.end();

  process.env.DATABASE_URL = url;
  process.env.SESSION_SECRET ??= "test-secret";
  const { migrate } = await import("../src/db/migrate.js");
  const { pool } = await import("../src/db/pool.js");
  await migrate();
  // Users, and everything that refers to them (missions, instances, ...).
  await pool.query("TRUNCATE app_user, session CASCADE");
  await pool.end();
}
