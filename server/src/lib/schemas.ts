import { z } from "zod";

export const ALLERGENS = ["gluten", "dairy", "eggs", "nuts", "peanuts", "soy", "fish", "shellfish", "sesame", "mustard"] as const;

export const sexSchema = z.enum(["MALE", "FEMALE"]);
export const activitySchema = z.enum(["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE"]);
export const goalSchema = z.enum(["WEIGHT_LOSS", "MUSCLE_GAIN", "MAINTENANCE", "HEALTHY", "BUDGET", "VEGETARIAN", "HIGH_PROTEIN", "LOW_CARB"]);
export const unitSchema = z.enum(["G", "ML", "PCS"]);
export const slotSchema = z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]);

export const profileSchema = z.object({
  sex: sexSchema,
  age: z.coerce.number().int().min(10).max(100),
  heightCm: z.coerce.number().min(100).max(250),
  weightKg: z.coerce.number().min(30).max(300),
  activity: activitySchema,
  goal: goalSchema,
  allergies: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  dislikedFoods: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
  mealsPerDay: z.coerce.number().int().min(1).max(6).default(3),
});

export type ProfileInput = z.infer<typeof profileSchema>;

export const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}/).transform((s) => s.slice(0, 10));
