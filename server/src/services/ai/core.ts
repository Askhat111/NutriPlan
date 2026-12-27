import { z } from "zod";
import { toGrams, type UnitCode } from "../../lib/units.js";
import { computeMacros, deriveTags, type Macros } from "../recipeUtils.js";

export interface LlmClient {
  messages: {
    create(params: {
      model: string;
      max_tokens: number;
      system: string;
      messages: { role: "user" | "assistant"; content: string }[];
    }): Promise<{ content: { type: string; text?: string }[] }>;
  };
}

export interface CatalogProduct {
  id: string;
  name: string;
  nameRu: string;
  category: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  allergens: string[];
  gramsPerPiece: number | null;
}

export interface AiRequest {
  pantry: { name: string; quantity: number; unit: string; expiresInDays: number | null }[];
  goal: string;
  target: Macros;
  allergies: string[];
  dislikedFoods: string[];
  maxMinutes: number;
  cuisine?: string;
  language: "en" | "ru" | "kk";
  slot: string;
  variation?: number;
}

export const aiRecipeSchema = z.object({
  title: z.string().trim().min(2).max(120),
  servings: z.number().int().min(1).max(8),
  time: z.number().int().min(1).max(240),
  ingredients: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        amount: z.number().positive().max(5000),
        unit: z.enum(["g", "ml", "pcs"]),
        fromPantry: z.boolean(),
      }),
    )
    .min(2)
    .max(25),
  steps: z.array(z.string().trim().min(2).max(600)).min(2).max(15),
  kcal: z.number().min(0),
  protein: z.number().min(0),
  fat: z.number().min(0),
  carbs: z.number().min(0),
  tags: z.array(z.string().max(30)).max(12).default([]),
});

export type AiRecipeJson = z.infer<typeof aiRecipeSchema>;

export class AiFailure extends Error {
  constructor(
    public reason: string,
    message?: string,
  ) {
    super(message ?? reason);
  }
}

export interface ResolvedIngredient {
  product: CatalogProduct;
  grams: number;
  amount: number;
  unit: UnitCode;
  fromPantry: boolean;
}

export interface ResolvedRecipe {
  title: string;
  servings: number;
  timeMinutes: number;
  steps: string[];
  tags: string[];
  ingredients: ResolvedIngredient[];
  macros: Macros;
}

export const buildSystemPrompt = (): string =>
  [
    "You are a professional nutritionist and chef that creates one practical recipe.",
    "Reply with a single JSON object and nothing else. No markdown, no code fences, no commentary.",
    'JSON shape: {"title": string, "servings": integer, "time": integer minutes, "ingredients": [{"name": string, "amount": number, "unit": "g"|"ml"|"pcs", "fromPantry": boolean}], "steps": [string], "kcal": number, "protein": number, "fat": number, "carbs": number, "tags": [string]}.',
    "kcal, protein, fat and carbs are per one serving. protein, fat and carbs are grams.",
    "Ingredient names must be copied exactly from the provided catalog list.",
    "Never use an ingredient that contains the user's allergens or disliked foods.",
  ].join("\n");

export const buildUserPrompt = (req: AiRequest, catalogNames: string[]): string => {
  const pantry = req.pantry.length
    ? req.pantry
        .map((p) => `${p.name} (${p.quantity} ${p.unit}${p.expiresInDays !== null ? `, expires in ${p.expiresInDays} days` : ""})`)
        .join("; ")
    : "empty";
  return [
    `Create one ${req.slot.toLowerCase()} recipe for the goal ${req.goal}.`,
    `Target per serving: about ${req.target.kcal} kcal, protein ${req.target.protein} g, fat ${req.target.fat} g, carbs ${req.target.carbs} g.`,
    `Maximum cooking time: ${req.maxMinutes} minutes.`,
    req.cuisine ? `Cuisine: ${req.cuisine}.` : "",
    `Allergens to avoid: ${req.allergies.join(", ") || "none"}.`,
    `Disliked foods: ${req.dislikedFoods.join(", ") || "none"}.`,
    `Pantry (prefer these, use items that expire soonest first): ${pantry}.`,
    "Mark fromPantry true only for ingredients that are in the pantry list.",
    `Write the title and steps in ${req.language === "ru" ? "Russian" : req.language === "kk" ? "Kazakh" : "English"}, but keep ingredient names exactly as in the catalog.`,
    req.variation ? `Variation number ${req.variation}: make it different from typical answers.` : "",
    `Catalog: ${catalogNames.join(", ")}`,
  ]
    .filter(Boolean)
    .join("\n");
};

export const extractJson = (text: string): unknown => {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) throw new AiFailure("invalid_json", "No JSON object found");
  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    throw new AiFailure("invalid_json", "Malformed JSON");
  }
};

const norm = (s: string): string => s.trim().toLowerCase();

export const matchProduct = (name: string, catalog: CatalogProduct[]): CatalogProduct | null => {
  const n = norm(name);
  const exact = catalog.find((p) => norm(p.name) === n || norm(p.nameRu) === n);
  if (exact) return exact;
  const partial = catalog.filter((p) => norm(p.name).includes(n) || n.includes(norm(p.name)) || norm(p.nameRu).includes(n));
  if (partial.length === 1) return partial[0];
  if (partial.length > 1) return [...partial].sort((a, b) => a.name.length - b.name.length)[0];
  return null;
};

export const resolveRecipe = (
  json: AiRecipeJson,
  req: AiRequest,
  catalog: CatalogProduct[],
  pantryProductIds: Set<string>,
): ResolvedRecipe => {
  const allergies = req.allergies.map(norm).filter(Boolean);
  const disliked = req.dislikedFoods.map(norm).filter(Boolean);
  const ingredients: ResolvedIngredient[] = [];
  const seen = new Set<string>();
  for (const ing of json.ingredients) {
    const product = matchProduct(ing.name, catalog);
    if (!product) throw new AiFailure("unknown_ingredient", `Unknown ingredient "${ing.name}"; use names from the catalog`);
    if (seen.has(product.id)) continue;
    seen.add(product.id);
    if (product.allergens.some((a) => allergies.includes(norm(a)))) {
      throw new AiFailure("allergen", `Ingredient "${product.name}" contains a forbidden allergen`);
    }
    if (disliked.some((d) => norm(product.name).includes(d) || norm(product.nameRu).includes(d))) {
      throw new AiFailure("disliked", `Ingredient "${product.name}" is disliked by the user`);
    }
    const unit: UnitCode = ing.unit === "g" ? "G" : ing.unit === "ml" ? "ML" : "PCS";
    ingredients.push({
      product,
      grams: Math.round(toGrams(ing.amount, unit, product.gramsPerPiece) * 10) / 10,
      amount: ing.amount,
      unit,
      fromPantry: pantryProductIds.has(product.id),
    });
  }
  if (ingredients.length < 2) throw new AiFailure("too_few_ingredients", "Recipe needs at least two known ingredients");
  const macros = computeMacros(
    ingredients.map((i) => ({ grams: i.grams, kcal: i.product.kcal, protein: i.product.protein, fat: i.product.fat, carbs: i.product.carbs })),
    json.servings,
  );
  if (req.target.kcal > 0) {
    const err = Math.abs(macros.kcal - req.target.kcal) / req.target.kcal;
    if (err > 0.4) {
      throw new AiFailure("kcal_mismatch", `Per-serving kcal computed from the catalog is ${macros.kcal} but the target is ${req.target.kcal}; adjust amounts`);
    }
  }
  const derived = deriveTags(
    ingredients.map((i) => ({ grams: i.grams, category: i.product.category, name: i.product.name, allergens: i.product.allergens })),
    macros,
    json.time,
  );
  return {
    title: json.title,
    servings: json.servings,
    timeMinutes: json.time,
    steps: json.steps,
    tags: [...new Set(derived)],
    ingredients,
    macros,
  };
};

const textOf = (res: { content: { type: string; text?: string }[] }): string =>
  res.content
    .filter((b) => b.type === "text")
    .map((b) => b.text ?? "")
    .join("");

export const requestRecipe = async (
  client: LlmClient,
  model: string,
  req: AiRequest,
  catalog: CatalogProduct[],
  pantryProductIds: Set<string>,
): Promise<ResolvedRecipe> => {
  const system = buildSystemPrompt();
  const prompt = buildUserPrompt(req, catalog.map((c) => c.name));
  const messages: { role: "user" | "assistant"; content: string }[] = [{ role: "user", content: prompt }];
  let lastError = "invalid_output";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const res = await client.messages.create({ model, max_tokens: 2000, system, messages });
    const text = textOf(res);
    try {
      const parsed = aiRecipeSchema.safeParse(extractJson(text));
      if (!parsed.success) {
        throw new AiFailure("invalid_schema", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
      }
      return resolveRecipe(parsed.data, req, catalog, pantryProductIds);
    } catch (e) {
      if (!(e instanceof AiFailure)) throw e;
      lastError = e.reason;
      messages.push({ role: "assistant", content: text || "{}" });
      messages.push({ role: "user", content: `Your previous answer was rejected: ${e.message}. Return only the corrected JSON object.` });
    }
  }
  throw new AiFailure(lastError, "Model returned invalid output twice");
};
