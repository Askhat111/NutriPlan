import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, HttpError } from "../lib/http.js";
import { requireAuth } from "../middleware/auth.js";
import { fetchOffByBarcode, importCandidate, searchOff } from "../services/openFoodFacts.js";
import { PRESETS } from "../services/presets.js";

export const productsRouter = Router();

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

productsRouter.get(
  "/search",
  asyncHandler(async (req, res) => {
    const { q, limit, category } = z
      .object({ q: z.string().trim().max(60).default(""), limit: z.coerce.number().int().min(1).max(50).default(20), category: z.string().optional() })
      .parse(req.query);
    const lower = q.toLowerCase();
    const where = {
      ...(category ? { category } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { nameRu: { contains: q } },
              { nameRu: { contains: lower } },
              { nameRu: { contains: capitalize(lower) } },
            ],
          }
        : {}),
    };
    const rows = await prisma.product.findMany({ where, take: 100, orderBy: { name: "asc" } });
    const starts = (p: { name: string; nameRu: string }): number =>
      p.name.toLowerCase().startsWith(lower) || p.nameRu.toLowerCase().startsWith(lower) ? 0 : 1;
    rows.sort((a, b) => starts(a) - starts(b) || a.name.length - b.name.length);
    res.json({ products: rows.slice(0, limit) });
  }),
);

productsRouter.get(
  "/presets",
  asyncHandler(async (_req, res) => {
    const names = [...new Set(PRESETS.flatMap((p) => p.items.map((i) => i.name)))];
    const products = await prisma.product.findMany({ where: { name: { in: names } } });
    const byName = new Map(products.map((p) => [p.name, p]));
    res.json({
      presets: PRESETS.map((p) => ({
        ...p,
        items: p.items.flatMap((i) => {
          const product = byName.get(i.name);
          return product ? [{ ...i, product }] : [];
        }),
      })),
    });
  }),
);

productsRouter.get(
  "/barcode/:code",
  asyncHandler(async (req, res) => {
    const code = z.string().regex(/^\d{6,14}$/).parse(req.params.code);
    const local = await prisma.product.findUnique({ where: { barcode: code } });
    if (local) {
      res.json({ product: local, source: "local" });
      return;
    }
    const candidate = await fetchOffByBarcode(code).catch(() => null);
    if (!candidate) throw new HttpError(404, "Product not found", "not_found");
    res.json({ candidate, source: "off" });
  }),
);

productsRouter.get(
  "/off-search",
  asyncHandler(async (req, res) => {
    const { q } = z.object({ q: z.string().trim().min(2).max(60) }).parse(req.query);
    const candidates = await searchOff(q).catch(() => []);
    res.json({ candidates });
  }),
);

productsRouter.post(
  "/import",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        barcode: z.string().regex(/^\d{6,14}$/),
        name: z.string().trim().min(1).max(120).optional(),
        kcal: z.number().min(0).max(1000).optional(),
        protein: z.number().min(0).max(100).optional(),
        fat: z.number().min(0).max(100).optional(),
        carbs: z.number().min(0).max(100).optional(),
        category: z.string().max(30).optional(),
        allergens: z.array(z.string()).optional(),
      })
      .parse(req.body);
    const fetched = body.kcal === undefined ? await fetchOffByBarcode(body.barcode).catch(() => null) : null;
    const candidate = fetched ?? {
      barcode: body.barcode,
      name: body.name ?? `Product ${body.barcode}`,
      category: body.category ?? "other",
      kcal: body.kcal ?? 0,
      protein: body.protein ?? 0,
      fat: body.fat ?? 0,
      carbs: body.carbs ?? 0,
      allergens: body.allergens ?? [],
    };
    if (!fetched && body.kcal === undefined) throw new HttpError(404, "Product not found", "not_found");
    res.status(201).json({ product: await importCandidate(candidate) });
  }),
);

productsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
    if (!product) throw new HttpError(404, "Product not found", "not_found");
    res.json({ product });
  }),
);
