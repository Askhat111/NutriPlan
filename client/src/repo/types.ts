import type {
  Alternative,
  CookableResult,
  GeneratedRecipe,
  Missing,
  PantryItem,
  PlanOptionsInput,
  PlanView,
  Preset,
  Product,
  ProfileInput,
  Progress,
  RecipeDetail,
  RecipeFilters,
  RecipeSummary,
  ShoppingItem,
  Slot,
  Targets,
  Lang,
  Unit,
} from "../lib/types";

export interface NewPantry {
  product: Product;
  quantity: number;
  unit: Unit;
  expiresAt: string | null;
  alwaysHave: boolean;
}

export interface GenerateRecipeInput {
  slot: Slot;
  maxMinutes: number;
  cuisine?: string;
  language: Lang;
  variation?: number;
  target?: { kcal: number; protein?: number; fat?: number; carbs?: number };
}

export interface Repo {
  mode: "server" | "guest";
  getProfile(): Promise<{ profile: ProfileInput | null; targets: Targets | null }>;
  saveProfile(p: ProfileInput): Promise<{ profile: ProfileInput; targets: Targets }>;
  listPantry(): Promise<PantryItem[]>;
  addPantry(i: NewPantry): Promise<void>;
  updatePantry(id: string, patch: Partial<{ quantity: number; unit: Unit; expiresAt: string | null; alwaysHave: boolean }>): Promise<void>;
  removePantry(id: string): Promise<void>;
  addPreset(preset: Preset): Promise<number>;
  getPlan(): Promise<PlanView | null>;
  generatePlan(o: PlanOptionsInput): Promise<PlanView>;
  regenerateDay(dayIndex: number): Promise<PlanView>;
  alternatives(mealId: string): Promise<Alternative[]>;
  swapMeal(mealId: string, recipeId: string): Promise<PlanView>;
  patchMeal(mealId: string, patch: { locked?: boolean; eaten?: boolean }): Promise<PlanView>;
  deletePlan(): Promise<void>;
  getShopping(): Promise<ShoppingItem[]>;
  setShoppingChecked(id: string, checked: boolean): Promise<void>;
  addShopping(product: Product, amount: number, unit: Unit): Promise<void>;
  removeShopping(id: string): Promise<void>;
  buyShopping(): Promise<number>;
  clearBought(): Promise<void>;
  getProgress(): Promise<Progress>;
  addWeight(weightKg: number, date: string): Promise<void>;
  removeWeight(id: string): Promise<void>;
  getWater(date: string): Promise<number>;
  addWater(date: string, deltaMl: number): Promise<number>;
  favoriteIds(): Promise<string[]>;
  toggleFavorite(recipeId: string): Promise<boolean>;
  recipeMatch(recipeId: string, servings: number): Promise<{ matchPercent: number; missing: Missing[] } | null>;
  cook(recipeId: string, servings: number, planMealId?: string): Promise<void>;
  cookable(): Promise<CookableResult[]>;
  listRecipes(f: RecipeFilters): Promise<{ recipes: RecipeSummary[]; total: number }>;
  getRecipe(id: string): Promise<{ recipe: RecipeDetail; favorite: boolean }>;
  updateRecipe(id: string, patch: Record<string, unknown>): Promise<RecipeDetail>;
  deleteRecipe(id: string): Promise<void>;
  generateRecipe(input: GenerateRecipeInput): Promise<GeneratedRecipe>;
  exportData(): Promise<unknown>;
  importData(data: unknown): Promise<void>;
}
