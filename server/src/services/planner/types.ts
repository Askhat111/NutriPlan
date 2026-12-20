import type { GoalCode } from "../nutrition.js";

export type Slot = "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";

export interface PlannerIngredient {
  productId: string;
  name: string;
  nameRu: string;
  category: string;
  grams: number;
  isStaple: boolean;
  allergens: string[];
  gramsPerPiece: number | null;
}

export interface PlannerRecipe {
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
  ingredients: PlannerIngredient[];
}

export interface PantryEntry {
  productId: string;
  grams: number;
  expiresAt?: string | null;
  alwaysHave: boolean;
}

export interface DayTargets {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface PlanOptions {
  goal: GoalCode;
  days: number;
  mealsPerDay: number;
  pantryOnly: boolean;
  allergies: string[];
  dislikedFoods: string[];
  targets: DayTargets;
  startDate: string;
  seed?: number;
}

export interface DraftMeal {
  id?: string;
  eaten?: boolean;
  slot: Slot;
  recipeId: string;
  servings: number;
  locked: boolean;
}

export interface DraftDay {
  dayIndex: number;
  date: string;
  meals: DraftMeal[];
}

export interface PlanDraft {
  days: DraftDay[];
}

export interface Missing {
  productId: string;
  name: string;
  nameRu: string;
  category: string;
  gramsPerPiece: number | null;
  grams: number;
}

export interface MealAnalysis {
  id?: string;
  eaten: boolean;
  slot: Slot;
  recipeId: string;
  servings: number;
  locked: boolean;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  matchPercent: number;
  missing: Missing[];
}

export interface DayAnalysis {
  dayIndex: number;
  date: string;
  meals: MealAnalysis[];
  totals: DayTargets;
}

export interface PlanAnalysis {
  days: DayAnalysis[];
  weeklyTotals: DayTargets;
  pantryUsagePercent: number;
}
