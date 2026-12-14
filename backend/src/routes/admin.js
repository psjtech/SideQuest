import { Router } from "express";
import { z } from "zod";
import { requireAdmin } from "../http/requireAdmin.js";
import { validateBody } from "../http/validate.js";
import { parseId } from "../http/schemas.js";
import { userRepository } from "../repositories/userRepository.js";
import { categoryRepository } from "../repositories/categoryRepository.js";
import { accountService, toAdminView } from "../services/accountService.js";

export const adminRouter = Router();
adminRouter.use(requireAdmin); // every route below: 401 / 403 checks (R01.7)

const idParam = (req) => parseId(req.params.id);

// GET /api/admin/users?q=: list and search users (R01.5)
adminRouter.get("/users", async (req, res) => {
  const query = String(req.query.q ?? "").trim().slice(0, 50);
  const users = await userRepository.search(query);
  res.json({ users: users.map(toAdminView) });
});

// PATCH /api/admin/users/:id  { "active": false }  (R01.5)
adminRouter.patch(
  "/users/:id",
  validateBody(z.object({ active: z.boolean() }).strict()),
  async (req, res) => {
    const user = await accountService.setUserActive(req.user, idParam(req), req.body.active);
    res.json({ user: toAdminView(user) });
  },
);

const categoryName = z.string().trim().min(2, "At least 2 characters").max(40, "At most 40 characters");

// GET /api/admin/categories: all categories, including deactivated ones (R01.6)
adminRouter.get("/categories", async (req, res) => {
  res.json({ categories: await categoryRepository.list({ includeInactive: true }) });
});

// POST /api/admin/categories  { "name": "Food" }
adminRouter.post(
  "/categories",
  validateBody(z.object({ name: categoryName }).strict()),
  async (req, res) => {
    res.status(201).json({ category: await accountService.createCategory(req.body.name) });
  },
);

// PATCH /api/admin/categories/:id  { "name"?: "...", "active"?: false }
adminRouter.patch(
  "/categories/:id",
  validateBody(z.object({ name: categoryName.optional(), active: z.boolean().optional() }).strict()),
  async (req, res) => {
    res.json({ category: await accountService.updateCategory(idParam(req), req.body) });
  },
);
