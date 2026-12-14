import pg from "pg";
import { config } from "../config.js";

// A pool keeps a few open connections to PostgreSQL and reuses them,
// instead of opening a new connection for every request.
export const pool = new pg.Pool({ connectionString: config.databaseUrl });

// Runs `work(client)` inside a transaction: either every query succeeds
// (COMMIT) or none of them take effect (ROLLBACK). Used later for
// acceptance and completion, which must be atomic (NFR-6, R04.2).
export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
