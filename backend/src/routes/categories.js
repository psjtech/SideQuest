import { Router } from "express";
import { categoryRepository } from "../repositories/categoryRepository.js";

export const categoriesRouter = Router();

// GET /api/categories: active categories, for the mission form and filters.
categoriesRouter.get("/", async (req, res) => {
  res.json({ categories: await categoryRepository.list() });
});
