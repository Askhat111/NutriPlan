export type Sex = "MALE" | "FEMALE";
export type Activity = "SEDENTARY" | "LIGHT" | "MODERATE" | "ACTIVE" | "VERY_ACTIVE";
export type Goal = "WEIGHT_LOSS" | "MUSCLE_GAIN" | "MAINTENANCE" | "HEALTHY" | "BUDGET" | "VEGETARIAN" | "HIGH_PROTEIN" | "LOW_CARB";
export type Unit = "G" | "ML" | "PCS";
export type Slot = "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";
export type Lang = "en" | "ru" | "kk";
export type Theme = "light" | "dark" | "system";
export const LANGS: Lang[] = ["en", "ru", "kk"];
export type UnitSystem = "metric" | "imperial";

export const GOALS: Goal[] = ["WEIGHT_LOSS", "MUSCLE_GAIN", "MAINTENANCE", "HEALTHY", "BUDGET", "VEGETARIAN", "HIGH_PROTEIN", "LOW_CARB"];
export const ACTIVITIES: Activity[] = ["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE"];
export const ALLERGENS = ["gluten", "dairy", "eggs", "nuts", "peanuts", "soy", "fish", "shellfish", "sesame", "mustard"] as const;
export const GOAL_EMOJI: Record<Goal, string> = {
  WEIGHT_LOSS: "🔥",
  MUSCLE_GAIN: "💪",
  MAINTENANCE: "⚖️",
  HEALTHY: "🥗",
  BUDGET: "💸",
  VEGETARIAN: "🌱",
  HIGH_PROTEIN: "🥩",
  LOW_CARB: "🥑",
};
export const CATEGORY_EMOJI: Record<string, string> = {
  vegetables: "🥕",
  fruits: "🍎",
  meat: "🥩",
  poultry: "🍗",
  fish: "🐟",
  dairy: "🥛",
  eggs: "🥚",
  grains: "🌾",
  bakery: "🍞",
  legumes: "🫘",
  nuts: "🥜",
  oils: "🫒",
  spices: "🧂",
  sweets: "🍯",
  beverages: "🥤",
  sauces: "🥫",
  other: "🛒",
};

export interface User {
  id: string;
  email: string;
  units: UnitSystem;
  language: Lang;
  hasProfile: boolean;
}

export interface ProfileInput {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  goal: Goal;
  allergies: string[];
  dislikedFoods: string[];
  mealsPerDay: number;
}

export interface Targets {
  bmr: number;
  tdee: number;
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

export interface Product {
  id: string;
  name: string;
  nameRu: string;
  emoji: string;
  category: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  allergens: string[];
  gramsPerPiece: number | null;
  isStaple?: boolean;
  barcode?: string | null;
}

export interface PantryItem {
  id: string;
  productId: string;
  quantity: number;
  unit: Unit;
  expiresAt: string | null;
  alwaysHave: boolean;
  product: Product;
}

export interface Preset {
  id: string;
  emoji: string;
  title: string;
  titleRu: string;
  items: { name: string; quantity: number; alwaysHave?: boolean; expiresInDays?: number; product: Product }[];
}

export interface RecipeSummary {
  id: string;
  title: string;
  titleRu: string | null;
  emoji: string;
  servings: number;
  timeMinutes: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  tags: string[];
  mealSlots: Slot[];
  source: "SEED" | "AI" | "USER";
  cuisine: string | null;
  ownerId: string | null;
  favorite?: boolean;
  matchPercent?: number | null;
  ingredientNames?: { name: string; nameRu: string }[];
}

export interface RecipeIngredient {
  id: string;
  productId: string;
  name: string;
  nameRu: string;
  emoji: string;
  category: string;
  allergens: string[];
  gramsPerPiece: number | null;
  grams: number;
  amount: number;
  unit: Unit;
  fromPantry: boolean;
}

export interface RecipeDetail extends RecipeSummary {
  description: string | null;
  steps: string[];
  stepsRu?: string[] | null;
  stepsKk?: string[] | null;
  nutrients?: { fiber: number; sugar: number; salt: number };
  ingredients: RecipeIngredient[];
}

export interface Missing {
  productId: string;
  name: string;
  nameRu: string;
  category: string;
  gramsPerPiece: number | null;
  grams: number;
}

export interface ViewMeal {
  id: string;
  slot: Slot;
  recipeId: string;
  servings: number;
  locked: boolean;
  eaten: boolean;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  matchPercent: number;
  missing: Missing[];
  recipe: RecipeSummary | null;
}

export interface ViewDay {
  id?: string;
  dayIndex: number;
  date: string;
  totals: Macros;
  meals: ViewMeal[];
}

export interface ShoppingEntry extends Missing {
  amount: number;
  unit: Unit;
}

export interface PlanView {
  id?: string;
  goal: Goal;
  mealsPerDay: number;
  pantryOnly: boolean;
  startDate: string;
  targets: Macros;
  days: ViewDay[];
  weeklyTotals: Macros;
  pantryUsagePercent: number;
  shopping: ShoppingEntry[];
}

export interface ShoppingItem {
  id: string;
  productId: string | null;
  name: string;
  nameRu: string;
  emoji: string;
  category: string;
  amount: number;
  unit: Unit;
  checked: boolean;
  bought: boolean;
}

export interface WeightEntry {
  id: string;
  date: string;
  weightKg: number;
}

export interface Adherence {
  overallPercent: number;
  streak: number;
  daily: { date: string; total: number; eaten: number; percent: number }[];
}

export interface Progress {
  weights: WeightEntry[];
  adherence: Adherence;
}

export interface Alternative {
  recipeId: string;
  servings: number;
  score: number;
  match: number;
  recipe: RecipeSummary;
}

export interface CookableResult {
  recipeId: string;
  matchPercent: number;
  missing: Missing[];
  recipe: RecipeSummary;
}

export interface GeneratedRecipe {
  recipe: RecipeDetail;
  source: "ai" | "cache" | "fallback";
  fallbackReason?: string;
  remaining: number;
}

export interface PlanOptionsInput {
  goal: Goal;
  days: number;
  mealsPerDay: number;
  pantryOnly: boolean;
  startDate: string;
}

export interface RecipeFilters {
  q?: string;
  goal?: Goal | "";
  diet?: string[];
  maxTime?: number;
  minKcal?: number;
  maxKcal?: number;
  ingredients?: string;
  source?: "SEED" | "AI" | "";
  favorites?: boolean;
  sort?: "title" | "time" | "kcal" | "match";
  excludeAllergens?: string[];
  page?: number;
}
