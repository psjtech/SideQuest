import { Router } from "express";
import { pool } from "../db/pool.js";

export const healthRouter = Router();

// GET /api/health: is the API up, and can it reach the database?
healthRouter.get("/", async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT now() AS db_now");
    res.json({ status: "ok", database: "ok", server_now: rows[0].db_now.toISOString() });
  } catch {
    res.status(503).json({ status: "degraded", database: "unreachable", server_now: new Date().toISOString() });
  }
});
