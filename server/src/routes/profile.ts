import { Router } from "express";
import { prisma } from "../db.js";
import { asyncHandler, requireUser } from "../lib/http.js";
import { ALLERGENS, goalSchema, profileSchema } from "../lib/schemas.js";
import { requireAuth } from "../middleware/auth.js";
import { calcTargets } from "../services/nutrition.js";
import { PRESETS } from "../services/presets.js";

export const profileRouter = Router();

profileRouter.get("/meta", (_req, res) => {
  res.json({ allergens: ALLERGENS, goals: goalSchema.options, presets: PRESETS.map((p) => ({ id: p.id, emoji: p.emoji, title: p.title, titleRu: p.titleRu })) });
});

profileRouter.get(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const profile = await prisma.profile.findUnique({ where: { userId: requireUser(req) } });
    if (!profile) {
      res.json({ profile: null, targets: null });
      return;
    }
    res.json({ profile, targets: calcTargets(profile, profile.goal) });
  }),
);

profileRouter.put(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const data = profileSchema.parse(req.body);
    const profile = await prisma.profile.upsert({ where: { userId }, update: data, create: { ...data, userId } });
    res.json({ profile, targets: calcTargets(profile, profile.goal) });
  }),
);

const bodySchema = profileSchema.pick({ sex: true, age: true, heightCm: true, weightKg: true, activity: true, goal: true });

profileRouter.post(
  "/engine/targets",
  asyncHandler(async (req, res) => {
    const body = bodySchema.parse(req.body);
    res.json({ targets: calcTargets(body, body.goal) });
  }),
);

