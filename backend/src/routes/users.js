import { Router } from "express";
import { AppError } from "../http/errors.js";
import { userRepository } from "../repositories/userRepository.js";

export const usersRouter = Router();

// GET /api/users/:username: public profile (R01.4). Email and preferred area
// are private, so they are not even selected from the database.
usersRouter.get("/:username", async (req, res) => {
  const user = await userRepository.findPublicByUsername(req.params.username);
  if (!user) throw AppError.notFound("User not found");
  res.json({ user });
});
