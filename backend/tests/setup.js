import { afterAll } from "vitest";
import { pool } from "../src/db/pool.js";

// Each test file runs in its own process with its own connection pool.
afterAll(() => pool.end());
