import { pool } from "../db/pool.js";
import { likePattern } from "./sql.js";

// All SQL about users lives here. Values are always passed as $1, $2 ...
// parameters, never glued into the SQL string, which prevents SQL injection.

const columns = `id, username, email, password_hash, role, active,
                 display_name, bio, preferred_area, created_at`;

export const userRepository = {
  async create({ username, email, passwordHash }) {
    const { rows } = await pool.query(
      `INSERT INTO app_user (username, email, password_hash)
       VALUES ($1, $2, $3) RETURNING ${columns}`,
      [username, email, passwordHash],
    );
    return rows[0];
  },

  // R01.3: log in with username OR email, both case-insensitive.
  async findByLogin(identifier) {
    const { rows } = await pool.query(
      `SELECT ${columns} FROM app_user
       WHERE lower(username) = lower($1) OR lower(email) = lower($1)`,
      [identifier],
    );
    return rows[0] ?? null;
  },

  async findById(id) {
    const { rows } = await pool.query(`SELECT ${columns} FROM app_user WHERE id = $1`, [id]);
    return rows[0] ?? null;
  },

  // R01.4: public profile, only for active accounts.
  async findPublicByUsername(username) {
    const { rows } = await pool.query(
      `SELECT username, display_name, bio, created_at FROM app_user
       WHERE lower(username) = lower($1) AND active`,
      [username],
    );
    return rows[0] ?? null;
  },

  // R01.4: only these three fields can be changed. A field left out of
  // `changes` keeps its value (COALESCE takes the first non-null value).
  async updateProfile(id, { display_name, bio, preferred_area }) {
    const { rows } = await pool.query(
      `UPDATE app_user SET
         display_name   = COALESCE($2, display_name),
         bio            = COALESCE($3, bio),
         preferred_area = COALESCE($4, preferred_area)
       WHERE id = $1 RETURNING ${columns}`,
      [id, display_name ?? null, bio ?? null, preferred_area ?? null],
    );
    return rows[0];
  },

  async updatePassword(id, passwordHash) {
    await pool.query("UPDATE app_user SET password_hash = $2 WHERE id = $1", [id, passwordHash]);
  },

  // R01.5: admin search by username, email or display name.
  // ILIKE = case-insensitive LIKE; likePattern escapes % and _ in the text.
  async search(query) {
    const { rows } = await pool.query(
      `SELECT ${columns} FROM app_user
       WHERE $1 = '' OR username ILIKE $2 ESCAPE '\\'
             OR email ILIKE $2 ESCAPE '\\' OR display_name ILIKE $2 ESCAPE '\\'
       ORDER BY created_at DESC LIMIT 100`,
      [query, likePattern(query)],
    );
    return rows;
  },

  async setActive(id, active) {
    const { rows } = await pool.query(
      `UPDATE app_user SET active = $2 WHERE id = $1 RETURNING ${columns}`,
      [id, active],
    );
    return rows[0] ?? null;
  },

  async recordLoginFailure(userId) {
    await pool.query("INSERT INTO login_failure (user_id) VALUES ($1)", [userId]);
  },

  async clearLoginFailures(userId) {
    await pool.query("DELETE FROM login_failure WHERE user_id = $1", [userId]);
  },

  // R01.3: five failures within 15 minutes block login for 15 minutes.
  // Take the user's 5 most recent failures. The account is locked when there
  // are 5 of them, they all fall within 15 minutes, and the newest (the one
  // that triggered the lock) is less than 15 minutes old. Attempts made while
  // locked are not recorded, so the lock does not keep extending itself.
  async isLocked(userId) {
    const { rows } = await pool.query(
      `SELECT count(*) = 5
              AND max(failed_at) - min(failed_at) <= interval '15 minutes'
              AND now() < max(failed_at) + interval '15 minutes' AS locked
       FROM (SELECT failed_at FROM login_failure
             WHERE user_id = $1 ORDER BY failed_at DESC LIMIT 5) AS recent`,
      [userId],
    );
    return rows[0].locked;
  },
};
