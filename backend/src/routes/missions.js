import { Router } from "express";
import { z } from "zod";
import { requireAuth, optionalAuth } from "../http/requireAuth.js";
import { validateBody } from "../http/validate.js";
import { parseId } from "../http/schemas.js";
import { missionService } from "../services/missionService.js";

export const missionsRouter = Router();

const wholeNumber = (min, max, label) =>
  z.number({ error: `${label} must be a number` }).int(`${label} must be a whole number`)
    .min(min, `${label}: at least ${min}`).max(max, `${label}: at most ${max}`);

// R02.1: everything a mission needs, checked before touching the database.
// The database CHECK constraints repeat the key rules as a safety net.
const missionSchema = z.object({
  title: z.string().trim().min(3, "At least 3 characters").max(80, "At most 80 characters"),
  presentation: z.string().trim().min(20, "At least 20 characters").max(600, "At most 600 characters"),
  category_id: z.uuid("Choose a category"),
  mode: z.enum(["standard", "secret_timed"], "Choose standard or secret timed"),
  duration_minutes: wholeNumber(5, 1440, "Duration").nullable().optional(),
  latitude: z.number().min(-90, "Between -90 and 90").max(90, "Between -90 and 90").nullable().optional(),
  longitude: z.number().min(-180, "Between -180 and 180").max(180, "Between -180 and 180").nullable().optional(),
  min_completed_missions: wholeNumber(0, 1000, "Minimum completed missions").default(0),
  min_account_age_days: wholeNumber(0, 3650, "Minimum account age").default(0),
  conditions_note: z.string().trim().max(300, "At most 300 characters").default(""),
  objectives: z.array(z.object({
    description: z.string().trim().min(5, "At least 5 characters").max(300, "At most 300 characters"),
    proof_requirement: z.enum(["none", "text", "image", "text_or_image"], "Choose a proof type"),
  }).strict()).min(1, "Add at least one objective").max(10, "At most 10 objectives"),
}).strict().superRefine((m, ctx) => {
  // Rules that involve two fields at once.
  if (m.mode === "secret_timed" && m.duration_minutes == null) {
    ctx.addIssue({ code: "custom", path: ["duration_minutes"], message: "Secret timed missions need a duration (5–1440 minutes)" });
  }
  if (m.mode === "standard" && m.duration_minutes != null) {
    ctx.addIssue({ code: "custom", path: ["duration_minutes"], message: "Standard missions have no time limit" });
  }
  if ((m.latitude == null) !== (m.longitude == null)) {
    ctx.addIssue({ code: "custom", path: [m.latitude == null ? "latitude" : "longitude"], message: "Give both latitude and longitude, or neither" });
  }
});

const id = (req) => parseId(req.params.id);

// POST /api/missions: create a draft (R02.1)
missionsRouter.post("/", requireAuth, validateBody(missionSchema), async (req, res) => {
  res.status(201).json({ mission: await missionService.create(req.user, req.body) });
});

// GET /api/missions/:id: public summary, or the full mission for its creator
missionsRouter.get("/:id", optionalAuth, async (req, res) => {
  res.json({ mission: await missionService.get(req.user, id(req)) });
});

// PATCH /api/missions/:id: replace the content (R02.3)
missionsRouter.patch("/:id", requireAuth, validateBody(missionSchema), async (req, res) => {
  res.json({ mission: await missionService.update(req.user, id(req), req.body) });
});

// DELETE /api/missions/:id: drafts only (R02.2)
missionsRouter.delete("/:id", requireAuth, async (req, res) => {
  await missionService.remove(req.user, id(req));
  res.status(204).end();
});

// POST /api/missions/:id/publish and /withdraw (R02.2, R02.7)
missionsRouter.post("/:id/publish", requireAuth, async (req, res) => {
  res.json({ mission: await missionService.publish(req.user, id(req)) });
});
missionsRouter.post("/:id/withdraw", requireAuth, async (req, res) => {
  res.json({ mission: await missionService.withdraw(req.user, id(req)) });
});

// GET /api/missions/:id/preview: the public summary, for the creator (R02.5)
missionsRouter.get("/:id/preview", requireAuth, async (req, res) => {
  res.json({ mission: await missionService.preview(req.user, id(req)) });
});
