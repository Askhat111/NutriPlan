import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, HttpError, requireUser } from "../lib/http.js";
import { unitSchema } from "../lib/schemas.js";
import { defaultUnit } from "../lib/units.js";
import { requireAuth } from "../middleware/auth.js";
import { syncShopping } from "../services/shoppingSync.js";

export const shoppingRouter = Router();
shoppingRouter.use(requireAuth);

const serialize = (i: {
  id: string;
  planId: string | null;
  productId: string | null;
  name: string;
  category: string;
  amount: number;
  unit: string;
  checked: boolean;
  bought: boolean;
  product: { nameRu: string; emoji: string } | null;
}) => ({
  id: i.id,
  planId: i.planId,
  productId: i.productId,
  name: i.name,
  nameRu: i.product?.nameRu ?? i.name,
  emoji: i.product?.emoji ?? "🛒",
  category: i.category,
  amount: i.amount,
  unit: i.unit,
  checked: i.checked,
  bought: i.bought,
});

const listItems = async (userId: string) => {
  const items = await prisma.shoppingItem.findMany({ where: { userId }, include: { product: { select: { nameRu: true, emoji: true } } }, orderBy: [{ category: "asc" }, { name: "asc" }] });
  return items.map(serialize);
};

shoppingRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json({ items: await listItems(requireUser(req)) });
  }),
);

shoppingRouter.post(
  "/rebuild",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const latest = await prisma.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { id: true } });
    if (latest) await syncShopping(userId, latest.id);
    res.json({ items: await listItems(userId) });
  }),
);

shoppingRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = z.object({ productId: z.string(), amount: z.coerce.number().min(0.1).max(100000), unit: unitSchema.optional() }).parse(req.body);
    const product = await prisma.product.findUnique({ where: { id: body.productId } });
    if (!product) throw new HttpError(404, "Product not found", "not_found");
    await prisma.shoppingItem.create({
      data: { userId, productId: product.id, name: product.name, category: product.category, amount: body.amount, unit: body.unit ?? defaultUnit(product) },
    });
    res.status(201).json({ items: await listItems(userId) });
  }),
);

shoppingRouter.post(
  "/buy",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = z.object({ ids: z.array(z.string()).optional() }).parse(req.body ?? {});
    const items = await prisma.shoppingItem.findMany({
      where: { userId, bought: false, ...(body.ids ? { id: { in: body.ids } } : { checked: true }) },
    });
    const planIds = new Set<string>();
    for (const item of items) {
      if (item.planId) planIds.add(item.planId);
      if (item.productId) {
        const existing = await prisma.pantryItem.findFirst({
          where: { userId, productId: item.productId, unit: item.unit, alwaysHave: false },
          orderBy: { createdAt: "asc" },
        });
        if (existing) await prisma.pantryItem.update({ where: { id: existing.id }, data: { quantity: existing.quantity + item.amount } });
        else await prisma.pantryItem.create({ data: { userId, productId: item.productId, quantity: item.amount, unit: item.unit } });
      }
    }
    await prisma.shoppingItem.updateMany({ where: { id: { in: items.map((i) => i.id) } }, data: { bought: true, checked: true } });
    for (const planId of planIds) await syncShopping(userId, planId);
    res.json({ bought: items.length, items: await listItems(userId) });
  }),
);

shoppingRouter.delete(
  "/bought",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    await prisma.shoppingItem.deleteMany({ where: { userId, bought: true } });
    res.json({ items: await listItems(userId) });
  }),
);

shoppingRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = z.object({ checked: z.boolean() }).parse(req.body);
    const r = await prisma.shoppingItem.updateMany({ where: { id: String(req.params.id), userId }, data: { checked: body.checked } });
    if (r.count === 0) throw new HttpError(404, "Item not found", "not_found");
    res.json({ items: await listItems(userId) });
  }),
);

shoppingRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    await prisma.shoppingItem.deleteMany({ where: { id: String(req.params.id), userId } });
    res.json({ items: await listItems(userId) });
  }),
);
