import type { Lang, ShoppingItem } from "./types";

const PRICE_PER_KG: Record<string, number> = {
  vegetables: 700,
  fruits: 1000,
  meat: 3800,
  poultry: 2200,
  fish: 4800,
  dairy: 900,
  eggs: 1400,
  grains: 700,
  bakery: 800,
  legumes: 1100,
  nuts: 6500,
  oils: 1800,
  spices: 4500,
  sweets: 2500,
  beverages: 500,
  sauces: 1800,
  other: 1800,
};

const DEFAULT_PIECE_GRAMS = 60;

export const estimateCost = (items: { category: string; grams: number }[]): number =>
  items.reduce((sum, i) => sum + (i.grams / 1000) * (PRICE_PER_KG[i.category] ?? PRICE_PER_KG.other), 0);

export const shoppingItemGrams = (i: Pick<ShoppingItem, "amount" | "unit">): number => (i.unit === "PCS" ? i.amount * DEFAULT_PIECE_GRAMS : i.amount);

export const fmtMoney = (value: number, lang: Lang): string => {
  const rounded = Math.round(value / 10) * 10;
  const locale = lang === "ru" ? "ru-RU" : lang === "kk" ? "kk-KZ" : "en-US";
  return `≈ ${rounded.toLocaleString(locale)} ₸`;
};
