import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../http/requireAuth.js";
import { validateBody } from "../http/validate.js";
import { passwordSchema } from "../http/schemas.js";
import { toOwnProfile } from "../services/authService.js";
import { accountService } from "../services/accountService.js";
import { userRepository } from "../repositories/userRepository.js";
import { missionService } from "../services/missionService.js";

export const meRouter = Router();
meRouter.use(requireAuth);

// GET /api/me: who am I? Used by the frontend to know if it is logged in.
meRouter.get("/", (req, res) => {
  res.json({ user: toOwnProfile(req.user) });
});

// R01.4: only display name, bio and preferred area. .strict() rejects any
// other field (like "role" or "email") with 422 instead of silently ignoring it.
const profileSchema = z.object({
  display_name: z.string().trim().max(50, "At most 50 characters").optional(),
  bio: z.string().trim().max(300, "At most 300 characters").optional(),
  preferred_area: z.string().trim().max(80, "At most 80 characters").optional(),
}).strict();

// PATCH /api/me
meRouter.patch("/", validateBody(profileSchema), async (req, res) => {
  const user = await userRepository.updateProfile(req.user.id, req.body);
  res.json({ user: toOwnProfile(user) });
});

const passwordChangeSchema = z.object({
  current_password: z.string().min(1, "Enter your current password").max(128),
  new_password: passwordSchema,
});

// POST /api/me/password (R01.8)
meRouter.post("/password", validateBody(passwordChangeSchema), async (req, res) => {
  await accountService.changePassword(req.user, req.sessionID, req.body);
  res.status(204).end();
});

// GET /api/me/missions: missions I created, in every state (R06.1, basic)
meRouter.get("/missions", async (req, res) => {
  res.json({ missions: await missionService.listMine(req.user) });
});
