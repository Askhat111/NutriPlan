import "dotenv/config";
import { PrismaClient, type MealSlot } from "@prisma/client";
import { productRows } from "./data/products.js";
import { recipeRows } from "./data/recipes.js";
import { computeMacros, deriveTags } from "../src/services/recipeUtils.js";
import { defaultUnit, fromGrams } from "../src/lib/units.js";

const prisma = new PrismaClient();

const SLOT: Record<string, MealSlot> = { B: "BREAKFAST", L: "LUNCH", D: "DINNER", S: "SNACK" };

const niceAmount = (n: number, unit: string): number => {
  if (unit === "PCS") return Math.max(0.5, Math.round(n * 2) / 2);
  return Math.round(n * 10) / 10;
};

async function seedProducts(): Promise<void> {
  for (const [name, nameRu, emoji, category, kcal, protein, fat, carbs, allergens, piece, staple] of productRows) {
    const data = {
      name,
      nameRu,
      emoji,
      category,
      kcal,
      protein,
      fat,
      carbs,
      allergens: allergens ? allergens.split(",") : [],
      gramsPerPiece: piece && piece > 0 ? piece : null,
      isStaple: staple === 1,
    };
    await prisma.product.upsert({ where: { name }, update: data, create: data });
  }
}

async function seedRecipes(): Promise<number> {
  const products = await prisma.product.findMany();
  const byName = new Map(products.map((p) => [p.name, p]));
  const existing = new Set((await prisma.recipe.findMany({ where: { source: "SEED" }, select: { title: true } })).map((r) => r.title));
  let created = 0;
  for (const [title, titleRu, emoji, slots, minutes, servings, ingredients, steps, cuisine] of recipeRows) {
    if (existing.has(title)) continue;
    const parsed = ingredients.split("|").map((part) => {
      const idx = part.lastIndexOf(":");
      const name = part.slice(0, idx);
      const grams = Number(part.slice(idx + 1));
      const product = byName.get(name);
      if (!product) throw new Error(`Recipe "${title}" references unknown product "${name}"`);
      if (!Number.isFinite(grams) || grams <= 0) throw new Error(`Recipe "${title}" has bad amount for "${name}"`);
      return { product, grams };
    });
    const macros = computeMacros(
      parsed.map((p) => ({ grams: p.grams, kcal: p.product.kcal, protein: p.product.protein, fat: p.product.fat, carbs: p.product.carbs })),
      servings,
    );
    const tags = deriveTags(
      parsed.map((p) => ({ grams: p.grams, category: p.product.category, name: p.product.name, allergens: p.product.allergens })),
      macros,
      minutes,
    );
    await prisma.recipe.create({
      data: {
        title,
        titleRu,
        emoji,
        servings,
        timeMinutes: minutes,
        ...macros,
        tags,
        mealSlots: slots.split("").map((c) => SLOT[c]),
        steps: steps.split("|"),
        cuisine: cuisine || null,
        source: "SEED",
        ingredients: {
          create: parsed.map(({ product, grams }) => {
            const unit = defaultUnit(product);
            return {
              productId: product.id,
              grams,
              unit,
              amount: niceAmount(fromGrams(grams, unit, product.gramsPerPiece), unit),
            };
          }),
        },
      },
    });
    created += 1;
  }
  return created;
}

async function main(): Promise<void> {
  await seedProducts();
  const created = await seedRecipes();
  const [products, recipes] = await Promise.all([prisma.product.count(), prisma.recipe.count({ where: { source: "SEED" } })]);
  console.log(`Seed complete: ${products} products, ${recipes} seed recipes (${created} new)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
