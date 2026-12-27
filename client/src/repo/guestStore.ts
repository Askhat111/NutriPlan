import type { Missing, PantryItem, PlanOptionsInput, ProfileInput, Product, ShoppingEntry, Unit, WeightEntry } from "../lib/types";

export interface DraftMealLocal {
  id?: string;
  slot: string;
  recipeId: string;
  servings: number;
  locked: boolean;
  eaten?: boolean;
}

export interface DraftLocal {
  days: { dayIndex: number; date: string; meals: DraftMealLocal[] }[];
}

export interface GuestManualItem {
  id: string;
  product: Product;
  amount: number;
  unit: Unit;
  checked: boolean;
}

export interface GuestData {
  profile: ProfileInput | null;
  pantry: PantryItem[];
  plan: { options: PlanOptionsInput; draft: DraftLocal } | null;
  favorites: string[];
  weights: WeightEntry[];
  water: Record<string, number>;
  checked: string[];
  manual: GuestManualItem[];
  lastShopping: ShoppingEntry[];
  lastMissing?: Missing[];
}

const KEY = "np_guest_data";

const empty = (): GuestData => ({ profile: null, pantry: [], plan: null, favorites: [], weights: [], water: {}, checked: [], manual: [], lastShopping: [] });

export const loadGuest = (): GuestData => {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty(), ...(JSON.parse(raw) as Partial<GuestData>) } : empty();
  } catch {
    return empty();
  }
};

export const saveGuest = (d: GuestData): void => {
  localStorage.setItem(KEY, JSON.stringify(d));
};

export const updateGuest = (fn: (d: GuestData) => void): GuestData => {
  const d = loadGuest();
  fn(d);
  saveGuest(d);
  return d;
};

export const clearGuest = (): void => {
  localStorage.removeItem(KEY);
};

export const hasGuestData = (): boolean => {
  const d = loadGuest();
  return Boolean(d.profile || d.pantry.length || d.plan || d.weights.length);
};
