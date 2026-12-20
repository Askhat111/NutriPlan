import { prisma } from "../db.js";
import { loadPantryRows, loadPool } from "./context.js";
import { rowsToEntries } from "./pantryOps.js";
import { analyzePlan, buildShoppingList } from "./planner/analysis.js";
import type { PlanDraft, Slot } from "./planner/types.js";
import { toShoppingEntry } from "./planService.js";

export const syncShopping = async (userId: string, planId: string): Promise<void> => {
  const plan = await prisma.mealPlan.findFirst({
    where: { id: planId, userId },
    include: { days: { include: { meals: { orderBy: { position: "asc" } } }, orderBy: { dayIndex: "asc" } } },
  });
  if (!plan) return;
  const [pool, pantry] = await Promise.all([loadPool(userId), loadPantryRows(userId)]);
  const draft: PlanDraft = {
    days: plan.days.map((d) => ({
      dayIndex: d.dayIndex,
      date: d.date.toISOString().slice(0, 10),
      meals: d.meals.map((m) => ({ slot: m.slot as Slot, recipeId: m.recipeId, servings: m.servings, locked: m.locked })),
    })),
  };
  const lines = buildShoppingList(analyzePlan(draft, pool.planner, rowsToEntries(pantry))).map(toShoppingEntry);
  const old = await prisma.shoppingItem.findMany({ where: { userId, planId, bought: false } });
  const checked = new Map(old.filter((o) => o.checked && o.productId).map((o) => [o.productId as string, true]));
  await prisma.$transaction([
    prisma.shoppingItem.deleteMany({ where: { userId, planId, bought: false } }),
    prisma.shoppingItem.createMany({
      data: lines.map((l) => ({
        userId,
        planId,
        productId: l.productId,
        name: l.name,
        category: l.category,
        amount: l.amount,
        unit: l.unit,
        checked: checked.get(l.productId) ?? false,
      })),
    }),
  ]);
};
