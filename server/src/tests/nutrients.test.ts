import { describe, expect, it } from "vitest";
import { productOverrides, sumNutrients } from "../../prisma/data/nutrients.js";
import { productRows } from "../../prisma/data/products.js";

describe("fiber, sugar and salt", () => {
  it("only overrides products that exist", () => {
    const names = new Set(productRows.map((r) => r[0]));
    expect(productOverrides.filter((n) => !names.has(n))).toEqual([]);
  });

  it("sums per serving and falls back to the category", () => {
    const res = sumNutrients(
      [
        { name: "Sugar", category: "sweets", grams: 20 },
        { name: "Salt", category: "spices", grams: 2 },
        { name: "Unknown veg", category: "vegetables", grams: 200 },
      ],
      2,
    );
    expect(res).toEqual({ fiber: 2.5, sugar: 13, salt: 1.1 });
  });
});
