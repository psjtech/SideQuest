import { pool } from "../db/pool.js";

// SQL for missions and objectives. Every function takes `db` first: either
// the pool, or a client inside a transaction (withTransaction).

const selectMission = `
  SELECT m.*, c.name AS category_name, c.active AS category_active,
         u.username AS creator_username, u.display_name AS creator_display_name,
         u.active AS creator_active
  FROM mission m
  JOIN category c ON c.id = m.category_id
  JOIN app_user u ON u.id = m.creator_id`;

function values(d) {
  return [
    d.title, d.presentation, d.category_id, d.mode, d.duration_minutes ?? null,
    d.latitude ?? null, d.longitude ?? null, d.min_completed_missions,
    d.min_account_age_days, d.conditions_note,
  ];
}

export const missionRepository = {
  // forUpdate: lock the mission row until the transaction ends, so two
  // requests (e.g. an edit and an acceptance) cannot change it at the same
  // time (R02.4). "OF m" locks only the mission, not its category or creator.
  async findById(db, id, { forUpdate = false } = {}) {
    const { rows } = await db.query(
      `${selectMission} WHERE m.id = $1 ${forUpdate ? "FOR UPDATE OF m" : ""}`,
      [id],
    );
    return rows[0] ?? null;
  },

  async findObjectives(db, missionId) {
    const { rows } = await db.query(
      `SELECT id, position, description, proof_requirement FROM objective
       WHERE mission_id = $1 ORDER BY position`,
      [missionId],
    );
    return rows;
  },

  async insert(db, creatorId, d) {
    const { rows } = await db.query(
      `INSERT INTO mission (title, presentation, category_id, mode, duration_minutes,
         latitude, longitude, min_completed_missions, min_account_age_days,
         conditions_note, creator_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
      [...values(d), creatorId],
    );
    return rows[0].id;
  },

  async update(db, id, d) {
    await db.query(
      `UPDATE mission SET title = $1, presentation = $2, category_id = $3, mode = $4,
         duration_minutes = $5, latitude = $6, longitude = $7,
         min_completed_missions = $8, min_account_age_days = $9,
         conditions_note = $10, updated_at = now()
       WHERE id = $11`,
      [...values(d), id],
    );
  },

  // Objectives are replaced as a whole; position = order in the list (1..10).
  // Safe only because editing is impossible once anyone has accepted (R02.3),
  // so no participant's progress can point at an old objective.
  async replaceObjectives(db, missionId, objectives) {
    await db.query("DELETE FROM objective WHERE mission_id = $1", [missionId]);
    for (const [index, o] of objectives.entries()) {
      await db.query(
        `INSERT INTO objective (mission_id, position, description, proof_requirement)
         VALUES ($1, $2, $3, $4)`,
        [missionId, index + 1, o.description, o.proof_requirement],
      );
    }
  },

  async setStatus(db, id, status) {
    await db.query("UPDATE mission SET status = $2, updated_at = now() WHERE id = $1", [id, status]);
  },

  async remove(db, id) {
    await db.query("DELETE FROM mission WHERE id = $1", [id]); // objectives cascade
  },

  // R06.1 (basic version): the creator's own missions, newest change first.
  async listByCreator(creatorId) {
    const { rows } = await pool.query(
      `SELECT m.id, m.title, m.mode, m.status, m.acceptance_count, m.updated_at,
              c.name AS category_name,
              (SELECT count(*) FROM objective o WHERE o.mission_id = m.id)::int AS objective_count
       FROM mission m JOIN category c ON c.id = m.category_id
       WHERE m.creator_id = $1
       ORDER BY m.updated_at DESC`,
      [creatorId],
    );
    return rows;
  },

  // R02.7: users with an active instance, to notify them of a withdrawal.
  async activeParticipantIds(db, missionId) {
    const { rows } = await db.query(
      `SELECT DISTINCT user_id FROM mission_instance WHERE mission_id = $1 AND state = 'active'`,
      [missionId],
    );
    return rows.map((r) => r.user_id);
  },
};
