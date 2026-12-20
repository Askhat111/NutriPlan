import { describe, expect, it } from "vitest";
import { calcBmr, calcTargets, calcTdee } from "../services/nutrition.js";

const male = { sex: "MALE" as const, age: 30, heightCm: 180, weightKg: 80, activity: "MODERATE" as const };
const female = { sex: "FEMALE" as const, age: 25, heightCm: 165, weightKg: 55, activity: "SEDENTARY" as const };

describe("nutrition", () => {
  it("computes Mifflin-St Jeor BMR", () => {
    expect(calcBmr(male)).toBe(1780);
    expect(calcBmr(female)).toBeCloseTo(10 * 55 + 6.25 * 165 - 125 - 161, 5);
  });

  it("applies activity factor for TDEE", () => {
    expect(calcTdee(male)).toBeCloseTo(1780 * 1.55, 5);
  });

  it("creates a deficit for weight loss and a surplus for muscle gain", () => {
    const loss = calcTargets(male, "WEIGHT_LOSS");
    const gain = calcTargets(male, "MUSCLE_GAIN");
    expect(loss.kcal).toBeLessThan(loss.tdee);
    expect(gain.kcal).toBeGreaterThan(gain.tdee);
  });

  it("keeps macros consistent with total kcal", () => {
    const t = calcTargets(male, "MAINTENANCE");
    const sum = t.protein * 4 + t.fat * 9 + t.carbs * 4;
    expect(Math.abs(sum - t.kcal)).toBeLessThan(20);
  });

  it("uses higher protein for high-protein goal and lower carbs for low-carb goal", () => {
    expect(calcTargets(male, "HIGH_PROTEIN").protein).toBeGreaterThan(calcTargets(male, "MAINTENANCE").protein);
    expect(calcTargets(male, "LOW_CARB").carbs).toBeLessThan(calcTargets(male, "MAINTENANCE").carbs);
  });

  it("never goes below a safe calorie floor", () => {
    const tiny = { sex: "FEMALE" as const, age: 60, heightCm: 150, weightKg: 40, activity: "SEDENTARY" as const };
    expect(calcTargets(tiny, "WEIGHT_LOSS").kcal).toBeGreaterThanOrEqual(1200);
  });
});
