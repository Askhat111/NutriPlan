export interface MacroIngredient {
  grams: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface Macros {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface TagIngredient {
  grams: number;
  category: string;
  name: string;
  allergens: string[];
}

export const computeMacros = (items: MacroIngredient[], servings: number): Macros => {
  const total = items.reduce(
    (acc, i) => {
      const f = i.grams / 100;
      acc.kcal += i.kcal * f;
      acc.protein += i.protein * f;
      acc.fat += i.fat * f;
      acc.carbs += i.carbs * f;
      return acc;
    },
    { kcal: 0, protein: 0, fat: 0, carbs: 0 },
  );
  const s = Math.max(1, servings);
  return {
    kcal: Math.round(total.kcal / s),
    protein: Math.round((total.protein / s) * 10) / 10,
    fat: Math.round((total.fat / s) * 10) / 10,
    carbs: Math.round((total.carbs / s) * 10) / 10,
  };
};

const ANIMAL = new Set(["meat", "poultry", "fish"]);
const PRICE: Record<string, number> = {
  vegetables: 1,
  fruits: 1.2,
  grains: 1,
  legumes: 1,
  eggs: 1.2,
  bakery: 1,
  dairy: 1.8,
  poultry: 2,
  meat: 3,
  fish: 3,
  nuts: 2.6,
  sweets: 1.5,
  oils: 1.2,
  spices: 1,
  beverages: 1,
  sauces: 1.4,
  other: 1.6,
};

export const deriveTags = (items: TagIngredient[], macros: Macros, minutes: number): string[] => {
  const tags = new Set<string>();
  const total = items.reduce((a, i) => a + i.grams, 0) || 1;
  const hasAnimal = items.some((i) => ANIMAL.has(i.category));
  const hasDairyEgg = items.some((i) => i.category === "dairy" || i.category === "eggs" || i.name === "Honey");
  if (!hasAnimal) tags.add("vegetarian");
  if (!hasAnimal && !hasDairyEgg) tags.add("vegan");
  if (!items.some((i) => i.allergens.includes("gluten"))) tags.add("gluten_free");
  if (!items.some((i) => i.allergens.includes("dairy"))) tags.add("dairy_free");
  if (minutes <= 20) tags.add("quick");
  const kcal = Math.max(1, macros.kcal);
  const proteinShare = (macros.protein * 4) / kcal;
  const carbShare = (macros.carbs * 4) / kcal;
  const plantShare =
    items.filter((i) => ["vegetables", "fruits", "legumes"].includes(i.category)).reduce((a, i) => a + i.grams, 0) / total;
  if (proteinShare >= 0.28 && macros.protein >= 20) tags.add("high_protein");
  if (carbShare <= 0.25 && macros.carbs <= 30) tags.add("low_carb");
  if (kcal <= 480 && (proteinShare >= 0.22 || plantShare >= 0.4)) tags.add("weight_loss");
  if (macros.protein >= 30 && kcal >= 480) tags.add("muscle_gain");
  if (plantShare >= 0.35 && kcal <= 700) tags.add("healthy");
  const price = items.reduce((a, i) => a + (PRICE[i.category] ?? 1.5) * i.grams, 0) / total;
  if (price <= 1.45) tags.add("budget");
  if (kcal >= 250 && kcal <= 800) tags.add("maintenance");
  return [...tags];
};
