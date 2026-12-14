import { pool } from "../db/pool.js";

// Sessions are rows in the `session` table; `sess` is the JSON the session
// middleware stores, which contains our userId.
export const sessionRepository = {
  // Log a user out everywhere, optionally keeping one session (the current one).
  // Used on deactivation (R01.5) and password change (R01.8).
  async deleteForUser(userId, exceptSid = null) {
    await pool.query(
      `DELETE FROM session WHERE sess->>'userId' = $1 AND ($2::varchar IS NULL OR sid <> $2)`,
      [userId, exceptSid],
    );
  },
};
