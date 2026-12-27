import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, requireUser } from "../lib/http.js";
import { dateString } from "../lib/schemas.js";
import { requireAuth } from "../middleware/auth.js";
import { today } from "../services/context.js";

export const waterRouter = Router();
waterRouter.use(requireAuth);

const MAX_ML = 10000;

waterRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const { date } = z.object({ date: dateString.optional() }).parse(req.query);
    const row = await prisma.waterLog.findUnique({ where: { userId_date: { userId, date: new Date(date ?? today()) } } });
    res.json({ ml: row?.ml ?? 0 });
  }),
);

waterRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = z.object({ deltaMl: z.coerce.number().int().min(-MAX_ML).max(MAX_ML), date: dateString.optional() }).parse(req.body);
    const date = new Date(body.date ?? today());
    const current = await prisma.waterLog.findUnique({ where: { userId_date: { userId, date } } });
    const ml = Math.min(MAX_ML, Math.max(0, (current?.ml ?? 0) + body.deltaMl));
    await prisma.waterLog.upsert({ where: { userId_date: { userId, date } }, update: { ml }, create: { userId, date, ml } });
    res.json({ ml });
  }),
);
