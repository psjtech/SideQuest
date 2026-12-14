import { pool } from "../db/pool.js";

export const categoryRepository = {
  async list({ includeInactive = false } = {}) {
    const { rows } = await pool.query(
      `SELECT id, name, active FROM category WHERE $1 OR active ORDER BY name`,
      [includeInactive],
    );
    return rows;
  },

  async findById(db, id) {
    const { rows } = await db.query("SELECT id, name, active FROM category WHERE id = $1", [id]);
    return rows[0] ?? null;
  },

  async create(name) {
    const { rows } = await pool.query(
      "INSERT INTO category (name) VALUES ($1) RETURNING id, name, active",
      [name],
    );
    return rows[0];
  },

  // R01.6: rename and/or (de)activate. There is no delete on purpose:
  // missions keep referring to their category.
  async update(id, { name, active }) {
    const { rows } = await pool.query(
      `UPDATE category SET name = COALESCE($2, name), active = COALESCE($3, active)
       WHERE id = $1 RETURNING id, name, active`,
      [id, name ?? null, active ?? null],
    );
    return rows[0] ?? null;
  },
};
