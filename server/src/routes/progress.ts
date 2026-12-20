import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, HttpError, requireUser } from "../lib/http.js";
import { dateString } from "../lib/schemas.js";
import { requireAuth } from "../middleware/auth.js";
import { today } from "../services/context.js";
import { computeAdherence } from "../services/progress.js";

export const progressRouter = Router();
progressRouter.use(requireAuth);

progressRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const [weights, days, profile] = await Promise.all([
      prisma.weightLog.findMany({ where: { userId }, orderBy: { date: "asc" } }),
      prisma.planDay.findMany({ where: { plan: { userId } }, include: { meals: { select: { eaten: true } } } }),
      prisma.profile.findUnique({ where: { userId }, select: { weightKg: true, goal: true } }),
    ]);
    const byDate = new Map<string, { date: string; total: number; eaten: number }>();
    for (const d of days) {
      const key = d.date.toISOString().slice(0, 10);
      const cur = byDate.get(key) ?? { date: key, total: 0, eaten: 0 };
      cur.total += d.meals.length;
      cur.eaten += d.meals.filter((m) => m.eaten).length;
      byDate.set(key, cur);
    }
    res.json({
      weights: weights.map((w) => ({ id: w.id, date: w.date.toISOString().slice(0, 10), weightKg: w.weightKg })),
      adherence: computeAdherence([...byDate.values()], today()),
      profileWeightKg: profile?.weightKg ?? null,
    });
  }),
);

progressRouter.post(
  "/weight",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = z.object({ weightKg: z.coerce.number().min(30).max(400), date: dateString.optional() }).parse(req.body);
    const date = new Date(body.date ?? today());
    const log = await prisma.weightLog.upsert({
      where: { userId_date: { userId, date } },
      update: { weightKg: body.weightKg },
      create: { userId, date, weightKg: body.weightKg },
    });
    const latest = await prisma.weightLog.findFirst({ where: { userId }, orderBy: { date: "desc" } });
    if (latest && latest.id === log.id) await prisma.profile.updateMany({ where: { userId }, data: { weightKg: body.weightKg } });
    res.status(201).json({ log: { id: log.id, date: log.date.toISOString().slice(0, 10), weightKg: log.weightKg } });
  }),
);

progressRouter.delete(
  "/weight/:id",
  asyncHandler(async (req, res) => {
    const r = await prisma.weightLog.deleteMany({ where: { id: String(req.params.id), userId: requireUser(req) } });
    if (r.count === 0) throw new HttpError(404, "Entry not found", "not_found");
    res.status(204).end();
  }),
);
