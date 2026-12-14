import { Router } from "express";
import { z } from "zod";
import { validateBody } from "../http/validate.js";
import { passwordSchema } from "../http/schemas.js";
import { authService, toOwnProfile } from "../services/authService.js";

export const authRouter = Router();

// R01.1 rules, checked before anything touches the database.
const registerSchema = z.object({
  username: z.string().trim()
    .regex(/^[A-Za-z0-9_]{3,20}$/, "3–20 letters, digits or underscores"),
  email: z.string().trim().max(254).pipe(z.email("Not a valid email address")),
  password: passwordSchema,
});

const loginSchema = z.object({
  login: z.string().trim().min(1, "Enter your username or email"),
  password: z.string().min(1, "Enter your password").max(128),
});

// Starts a fresh session for the user. regenerate() gives a new session id,
// so an id an attacker planted before login becomes useless (session fixation).
function startSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      req.session.userId = user.id;
      req.session.save((saveError) => (saveError ? reject(saveError) : resolve()));
    });
  });
}

// POST /api/auth/register: create the account and log the user in.
authRouter.post("/register", validateBody(registerSchema), async (req, res) => {
  const user = await authService.register(req.body);
  await startSession(req, user);
  res.status(201).json({ user: toOwnProfile(user) });
});

// POST /api/auth/login
authRouter.post("/login", validateBody(loginSchema), async (req, res) => {
  const user = await authService.login(req.body);
  await startSession(req, user);
  res.json({ user: toOwnProfile(user) });
});

// POST /api/auth/logout: delete the session on the server, clear the cookie.
authRouter.post("/logout", async (req, res) => {
  await new Promise((resolve, reject) =>
    req.session.destroy((error) => (error ? reject(error) : resolve())),
  );
  res.clearCookie("sq.sid");
  res.status(204).end();
});
