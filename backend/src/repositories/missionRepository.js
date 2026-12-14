import { pool } from "../db/pool.js";
import { likePattern } from "./sql.js";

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

// SQL expression for the viewer's availability status of mission "m" (R03.3),
// in the SRS order: Withdrawn; Already Active (the viewer has an active
// instance); Completed; else Available. viewerParam is the viewer's id, or
// NULL for a visitor (then EXISTS is always false).
function availabilitySql(viewerParam) {
  return `CASE
    WHEN m.status = 'withdrawn' THEN 'withdrawn'
    WHEN EXISTS (SELECT 1 FROM mission_instance i WHERE i.mission_id = m.id
                 AND i.user_id = ${viewerParam}::uuid AND i.state = 'active') THEN 'active'
    WHEN EXISTS (SELECT 1 FROM mission_instance i WHERE i.mission_id = m.id
                 AND i.user_id = ${viewerParam}::uuid AND i.state = 'completed') THEN 'completed'
    ELSE 'available' END`;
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

  // R03.1–R03.4, R03.6: one page of the public list.
  // - only published/withdrawn missions of ACTIVE creators (never drafts);
  // - keyword search in title and presentation only, never objectives (R03.2);
  // - withdrawn missions only when the "withdrawn" status filter is chosen.
  async listPublic({ viewerId, q, categoryId, mode, status, limit, offset }) {
    const page = (pageLimit, pageOffset) => pool.query(
      `WITH listed AS (
         SELECT m.id, m.title, m.presentation, m.mode, m.duration_minutes,
                m.latitude, m.longitude, m.min_completed_missions,
                m.min_account_age_days, m.conditions_note, m.status, m.created_at,
                m.category_id, c.name AS category_name,
                u.username AS creator_username, u.display_name AS creator_display_name,
                (SELECT count(*) FROM objective o WHERE o.mission_id = m.id)::int AS objective_count,
                ${availabilitySql("$1")} AS availability
         FROM mission m
         JOIN category c ON c.id = m.category_id
         JOIN app_user u ON u.id = m.creator_id
         WHERE u.active
           AND m.status IN ('published', 'withdrawn')
           AND ($2 = '' OR m.title ILIKE $3 ESCAPE '\\' OR m.presentation ILIKE $3 ESCAPE '\\')
           AND ($4::uuid IS NULL OR m.category_id = $4)
           AND ($5::text IS NULL OR m.mode = $5)
       )
       SELECT *, count(*) OVER () AS total FROM listed
       WHERE CASE WHEN $6::text IS NULL THEN availability <> 'withdrawn' ELSE availability = $6 END
       ORDER BY created_at DESC, id
       LIMIT $7 OFFSET $8`,
      [viewerId, q, likePattern(q), categoryId, mode, status, pageLimit, pageOffset],
    );
    const totalOf = (rows) => (rows.length ? Number(rows[0].total) : 0);

    const { rows } = await page(limit, offset);
    // The total (count(*) OVER ()) travels on every returned row. A page past
    // the end has no rows, so read the total from the first row of the list.
    if (rows.length === 0 && offset > 0) {
      return { rows, total: totalOf((await page(1, 0)).rows) };
    }
    return { rows, total: totalOf(rows) };
  },

  // R03.5: published missions with a location inside the visible map area.
  async listForMap({ minLon, minLat, maxLon, maxLat }) {
    const { rows } = await pool.query(
      `SELECT m.id, m.title, m.mode, m.latitude, m.longitude, c.name AS category_name
       FROM mission m
       JOIN category c ON c.id = m.category_id
       JOIN app_user u ON u.id = m.creator_id
       WHERE u.active AND m.status = 'published' AND m.latitude IS NOT NULL
         AND m.longitude BETWEEN $1 AND $3 AND m.latitude BETWEEN $2 AND $4
       ORDER BY m.created_at DESC LIMIT 500`,
      [minLon, minLat, maxLon, maxLat],
    );
    return rows;
  },

  async availabilityFor(missionId, viewerId) {
    const { rows } = await pool.query(
      `SELECT ${availabilitySql("$2")} AS availability FROM mission m WHERE m.id = $1`,
      [missionId, viewerId],
    );
    return rows[0]?.availability;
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
