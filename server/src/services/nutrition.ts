export type SexCode = "MALE" | "FEMALE";
export type ActivityCode = "SEDENTARY" | "LIGHT" | "MODERATE" | "ACTIVE" | "VERY_ACTIVE";
export type GoalCode =
  | "WEIGHT_LOSS"
  | "MUSCLE_GAIN"
  | "MAINTENANCE"
  | "HEALTHY"
  | "BUDGET"
  | "VEGETARIAN"
  | "HIGH_PROTEIN"
  | "LOW_CARB";

export interface BodyInput {
  sex: SexCode;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityCode;
}

export interface Targets {
  bmr: number;
  tdee: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export const ACTIVITY_FACTOR: Record<ActivityCode, number> = {
  SEDENTARY: 1.2,
  LIGHT: 1.375,
  MODERATE: 1.55,
  ACTIVE: 1.725,
  VERY_ACTIVE: 1.9,
};

const KCAL_FACTOR: Record<GoalCode, number> = {
  WEIGHT_LOSS: 0.8,
  MUSCLE_GAIN: 1.1,
  MAINTENANCE: 1,
  HEALTHY: 1,
  BUDGET: 1,
  VEGETARIAN: 1,
  HIGH_PROTEIN: 1,
  LOW_CARB: 0.95,
};

const PROTEIN_PER_KG: Record<GoalCode, number> = {
  WEIGHT_LOSS: 2,
  MUSCLE_GAIN: 2,
  MAINTENANCE: 1.4,
  HEALTHY: 1.2,
  BUDGET: 1.3,
  VEGETARIAN: 1.4,
  HIGH_PROTEIN: 2.2,
  LOW_CARB: 1.8,
};

const FAT_SHARE: Record<GoalCode, number> = {
  WEIGHT_LOSS: 0.3,
  MUSCLE_GAIN: 0.25,
  MAINTENANCE: 0.3,
  HEALTHY: 0.3,
  BUDGET: 0.3,
  VEGETARIAN: 0.3,
  HIGH_PROTEIN: 0.28,
  LOW_CARB: 0.45,
};

export const calcBmr = (b: Pick<BodyInput, "sex" | "age" | "heightCm" | "weightKg">): number =>
  10 * b.weightKg + 6.25 * b.heightCm - 5 * b.age + (b.sex === "MALE" ? 5 : -161);

export const calcTdee = (b: BodyInput): number => calcBmr(b) * ACTIVITY_FACTOR[b.activity];

export const calcTargets = (b: BodyInput, goal: GoalCode): Targets => {
  const bmr = calcBmr(b);
  const tdee = bmr * ACTIVITY_FACTOR[b.activity];
  const floor = b.sex === "MALE" ? 1500 : 1200;
  const kcal = Math.max(floor, tdee * KCAL_FACTOR[goal]);
  const protein = PROTEIN_PER_KG[goal] * b.weightKg;
  const fat = (kcal * FAT_SHARE[goal]) / 9;
  const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);
  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    kcal: Math.round(kcal),
    protein: Math.round(protein),
    fat: Math.round(fat),
    carbs: Math.round(carbs),
  };
};
