import { defineConfig } from "vitest/config";

// API tests run against a separate database, so they never touch demo data.
// Requires PostgreSQL on localhost:5432 (e.g. `docker compose up db`).
const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? "postgres://sidequest:sidequest@localhost:5432/sidequest_test";

export default defineConfig({
  test: {
    globalSetup: "./tests/globalSetup.js",
    setupFiles: ["./tests/setup.js"],
    env: { DATABASE_URL: testDatabaseUrl, SESSION_SECRET: "test-secret", NODE_ENV: "test" },
    fileParallelism: false, // test files share one database: run them one at a time
  },
});
