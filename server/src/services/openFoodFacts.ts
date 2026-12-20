import { prisma } from "../db.js";

const UA = "NutriPlan/1.0 (self-hosted meal planner)";

const ALLERGEN_MAP: Record<string, string> = {
  milk: "dairy",
  gluten: "gluten",
  eggs: "eggs",
  nuts: "nuts",
  peanuts: "peanuts",
  soybeans: "soy",
  fish: "fish",
  crustaceans: "shellfish",
  molluscs: "shellfish",
  "sesame-seeds": "sesame",
  mustard: "mustard",
};

const CATEGORY_HINTS: [string, string][] = [
  ["dairies", "dairy"],
  ["milk", "dairy"],
  ["cheese", "dairy"],
  ["meat", "meat"],
  ["poultry", "poultry"],
  ["fish", "fish"],
  ["seafood", "fish"],
  ["vegetable", "vegetables"],
  ["fruit", "fruits"],
  ["cereal", "grains"],
  ["pasta", "grains"],
  ["bread", "bakery"],
  ["legume", "legumes"],
  ["nut", "nuts"],
  ["oil", "oils"],
  ["beverage", "beverages"],
  ["sauce", "sauces"],
  ["sweet", "sweets"],
  ["chocolate", "sweets"],
  ["egg", "eggs"],
];

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  nutriments?: Record<string, number | string>;
  categories_tags?: string[];
  allergens_tags?: string[];
}

export interface OffCandidate {
  barcode: string;
  name: string;
  category: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  allergens: string[];
}

const num = (v: unknown): number => {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};

export const mapOffProduct = (p: OffProduct): OffCandidate | null => {
  const name = (p.product_name_en || p.product_name || "").trim();
  const barcode = (p.code || "").trim();
  if (!name || !barcode) return null;
  const n = p.nutriments ?? {};
  const kcal = num(n["energy-kcal_100g"]) || num(n["energy_100g"]) / 4.184;
  const tags = (p.categories_tags ?? []).join(" ").toLowerCase();
  const category = CATEGORY_HINTS.find(([hint]) => tags.includes(hint))?.[1] ?? "other";
  const allergens = [
    ...new Set((p.allergens_tags ?? []).map((t) => ALLERGEN_MAP[t.replace(/^en:/, "")]).filter((x): x is string => Boolean(x))),
  ];
  return {
    barcode,
    name: name.slice(0, 120),
    category,
    kcal: Math.round(kcal),
    protein: Math.round(num(n["proteins_100g"]) * 10) / 10,
    fat: Math.round(num(n["fat_100g"]) * 10) / 10,
    carbs: Math.round(num(n["carbohydrates_100g"]) * 10) / 10,
    allergens,
  };
};

export const fetchOffByBarcode = async (barcode: string, fetcher: typeof fetch = fetch): Promise<OffCandidate | null> => {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=code,product_name,product_name_en,nutriments,categories_tags,allergens_tags`;
  const res = await fetcher(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) return null;
  const json = (await res.json()) as { status?: number; product?: OffProduct };
  if (json.status !== 1 || !json.product) return null;
  return mapOffProduct({ ...json.product, code: json.product.code ?? barcode });
};

export const searchOff = async (query: string, fetcher: typeof fetch = fetch): Promise<OffCandidate[]> => {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=10&fields=code,product_name,product_name_en,nutriments,categories_tags,allergens_tags`;
  const res = await fetcher(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) return [];
  const json = (await res.json()) as { products?: OffProduct[] };
  return (json.products ?? []).map(mapOffProduct).filter((c): c is OffCandidate => c !== null && c.kcal > 0);
};

export const importCandidate = async (c: OffCandidate) => {
  const existing = await prisma.product.findUnique({ where: { barcode: c.barcode } });
  if (existing) return existing;
  const taken = await prisma.product.findUnique({ where: { name: c.name } });
  return prisma.product.create({
    data: {
      name: taken ? `${c.name} (${c.barcode})` : c.name,
      nameRu: c.name,
      category: c.category,
      kcal: c.kcal,
      protein: c.protein,
      fat: c.fat,
      carbs: c.carbs,
      allergens: c.allergens,
      barcode: c.barcode,
      source: "off",
      emoji: "🛒",
    },
  });
};
