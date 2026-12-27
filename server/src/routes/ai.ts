import { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { asyncHandler, requireUser } from "../lib/http.js";
import { slotSchema } from "../lib/schemas.js";
import { requireAuth } from "../middleware/auth.js";
import { generateForUser, usedToday } from "../services/ai/aiService.js";

export const aiRouter = Router();

const bodySchema = z.object({
  goal: z.string().optional(),
  target: z
    .object({
      kcal: z.number().min(50).max(2500),
      protein: z.number().min(0).max(300).optional(),
      fat: z.number().min(0).max(300).optional(),
      carbs: z.number().min(0).max(500).optional(),
    })
    .optional(),
  slot: slotSchema.default("LUNCH"),
  maxMinutes: z.number().int().min(5).max(240).default(45),
  cuisine: z.string().trim().max(40).optional(),
  language: z.enum(["en", "ru", "kk"]).default("en"),
  variation: z.number().int().min(0).max(1000).optional(),
});

aiRouter.get(
  "/quota",
  requireAuth,
  asyncHandler(async (req, res) => {
    const used = await usedToday(requireUser(req));
    res.json({ limit: config.aiDailyLimit, used, remaining: Math.max(0, config.aiDailyLimit - used), enabled: Boolean(config.anthropicKey) });
  }),
);

aiRouter.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = bodySchema.parse(req.body);
    const outcome = await generateForUser(requireUser(req), body);
    res.json(outcome);
  }),
);
