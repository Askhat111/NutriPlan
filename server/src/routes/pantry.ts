import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, HttpError, requireUser } from "../lib/http.js";
import { dateString, unitSchema } from "../lib/schemas.js";
import { defaultUnit, fromGrams, round1 } from "../lib/units.js";
import { requireAuth } from "../middleware/auth.js";
import { PRESETS } from "../services/presets.js";

export const pantryRouter = Router();
pantryRouter.use(requireAuth);

const itemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().min(0).max(100000),
  unit: unitSchema.optional(),
  expiresAt: dateString.nullable().optional(),
  alwaysHave: z.boolean().default(false),
});

const serialize = (i: { id: string; productId: string; quantity: number; unit: string; expiresAt: Date | null; alwaysHave: boolean; product: unknown }) => ({
  id: i.id,
  productId: i.productId,
  quantity: i.quantity,
  unit: i.unit,
  expiresAt: i.expiresAt ? i.expiresAt.toISOString().slice(0, 10) : null,
  alwaysHave: i.alwaysHave,
  product: i.product,
});

pantryRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const items = await prisma.pantryItem.findMany({
      where: { userId: requireUser(req) },
      include: { product: true },
      orderBy: [{ alwaysHave: "asc" }, { expiresAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    });
    res.json({ items: items.map(serialize) });
  }),
);

pantryRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = itemSchema.parse(req.body);
    const product = await prisma.product.findUnique({ where: { id: body.productId } });
    if (!product) throw new HttpError(404, "Product not found", "not_found");
    const unit = body.unit ?? defaultUnit(product);
    const item = await prisma.pantryItem.create({
      data: {
        userId,
        productId: body.productId,
        quantity: body.alwaysHave ? 0 : body.quantity,
        unit,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
        alwaysHave: body.alwaysHave,
      },
      include: { product: true },
    });
    res.status(201).json({ item: serialize(item) });
  }),
);

pantryRouter.post(
  "/presets/:id",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const preset = PRESETS.find((p) => p.id === req.params.id);
    if (!preset) throw new HttpError(404, "Preset not found", "not_found");
    const products = await prisma.product.findMany({ where: { name: { in: preset.items.map((i) => i.name) } } });
    const byName = new Map(products.map((p) => [p.name, p]));
    const existing = await prisma.pantryItem.findMany({ where: { userId, productId: { in: products.map((p) => p.id) } } });
    const have = new Set(existing.map((e) => e.productId));
    const rows = preset.items.flatMap((i) => {
      const p = byName.get(i.name);
      if (!p || have.has(p.id)) return [];
      const unit = defaultUnit(p);
      return [
        {
          userId,
          productId: p.id,
          quantity: i.alwaysHave ? 0 : round1(fromGrams(i.quantity, unit, p.gramsPerPiece)),
          unit,
          alwaysHave: Boolean(i.alwaysHave),
          expiresAt: i.expiresInDays ? new Date(Date.now() + i.expiresInDays * 86400000) : null,
        },
      ];
    });
    await prisma.pantryItem.createMany({ data: rows });
    res.status(201).json({ added: rows.length });
  }),
);

pantryRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = itemSchema.partial().omit({ productId: true }).parse(req.body);
    const found = await prisma.pantryItem.findFirst({ where: { id: String(req.params.id), userId } });
    if (!found) throw new HttpError(404, "Item not found", "not_found");
    const item = await prisma.pantryItem.update({
      where: { id: found.id },
      data: {
        ...(body.quantity !== undefined ? { quantity: body.quantity } : {}),
        ...(body.unit ? { unit: body.unit } : {}),
        ...(body.alwaysHave !== undefined ? { alwaysHave: body.alwaysHave } : {}),
        ...(body.expiresAt !== undefined ? { expiresAt: body.expiresAt ? new Date(body.expiresAt) : null } : {}),
      },
      include: { product: true },
    });
    res.json({ item: serialize(item) });
  }),
);

pantryRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const r = await prisma.pantryItem.deleteMany({ where: { id: String(req.params.id), userId } });
    if (r.count === 0) throw new HttpError(404, "Item not found", "not_found");
    res.status(204).end();
  }),
);

export { serialize as serializePantryItem };
