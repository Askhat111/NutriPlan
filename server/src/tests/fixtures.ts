import type { PlannerIngredient, PlannerRecipe, Slot } from "../services/planner/types.js";

export const ing = (name: string, grams: number, extra: Partial<PlannerIngredient> = {}): PlannerIngredient => ({
  productId: `p-${name}`,
  name,
  nameRu: name,
  category: "other",
  grams,
  isStaple: false,
  allergens: [],
  gramsPerPiece: null,
  ...extra,
});

export const recipe = (id: string, over: Partial<PlannerRecipe> = {}): PlannerRecipe => ({
  id,
  title: id,
  titleRu: null,
  emoji: "🍽️",
  servings: 1,
  timeMinutes: 20,
  kcal: 500,
  protein: 30,
  fat: 20,
  carbs: 50,
  tags: ["maintenance"],
  mealSlots: ["LUNCH", "DINNER"] as Slot[],
  ingredients: [ing(`${id}-a`, 100), ing(`${id}-b`, 100)],
  ...over,
});

export const pool = (): PlannerRecipe[] => {
  const out: PlannerRecipe[] = [];
  for (let i = 0; i < 8; i += 1) out.push(recipe(`b${i}`, { mealSlots: ["BREAKFAST"], kcal: 350 + i * 10 }));
  for (let i = 0; i < 12; i += 1) out.push(recipe(`m${i}`, { mealSlots: ["LUNCH", "DINNER"], kcal: 520 + i * 15 }));
  for (let i = 0; i < 5; i += 1) out.push(recipe(`s${i}`, { mealSlots: ["SNACK"], kcal: 150 + i * 20 }));
  return out;
};

export const targets = { kcal: 2000, protein: 120, fat: 70, carbs: 230 };
