import { describe, expect, it } from "vitest";
import { productRows } from "../../prisma/data/products.js";
import { recipeRows } from "../../prisma/data/recipes.js";
import { ALLERGENS } from "../lib/schemas.js";
import { computeMacros, deriveTags } from "../services/recipeUtils.js";

describe("seed data", () => {
  const byName = new Map(productRows.map((p) => [p[0], p]));

  it("has about 300 unique products", () => {
    expect(productRows.length).toBeGreaterThanOrEqual(300);
    expect(byName.size).toBe(productRows.length);
  });

  it("uses only known allergens", () => {
    for (const row of productRows) {
      const allergens = row[8] ? row[8].split(",") : [];
      for (const a of allergens) expect(ALLERGENS as readonly string[]).toContain(a);
    }
  });

  it("has plausible macros per 100 g", () => {
    for (const [name, , , , kcal, p, f, c] of productRows) {
      expect(p + f + c, name).toBeLessThanOrEqual(101);
      const estimated = p * 4 + f * 9 + c * 4;
      if (kcal >= 100 && kcal < 800 && !name.startsWith("Vanilla")) expect(estimated, name).toBeGreaterThanOrEqual(kcal * 0.7);
    }
  });

  it("has 100 recipes referencing known products", () => {
    expect(recipeRows.length).toBeGreaterThanOrEqual(100);
    const titles = new Set<string>();
    for (const row of recipeRows) {
      expect(titles.has(row[0]), row[0]).toBe(false);
      titles.add(row[0]);
      for (const part of row[6].split("|")) {
        const idx = part.lastIndexOf(":");
        expect(byName.has(part.slice(0, idx)), `${row[0]}: ${part}`).toBe(true);
        expect(Number(part.slice(idx + 1))).toBeGreaterThan(0);
      }
      expect(row[7].split("|").length).toBeGreaterThanOrEqual(2);
    }
  });

  it("produces sane per-serving calories", () => {
    for (const row of recipeRows) {
      const items = row[6].split("|").map((part) => {
        const idx = part.lastIndexOf(":");
        const p = byName.get(part.slice(0, idx))!;
        return { grams: Number(part.slice(idx + 1)), kcal: p[4], protein: p[5], fat: p[6], carbs: p[7] };
      });
      const macros = computeMacros(items, row[5]);
      const isSnack = row[3] === "S";
      expect(macros.kcal, row[0]).toBeGreaterThan(isSnack ? 100 : 150);
      expect(macros.kcal, row[0]).toBeLessThan(950);
    }
  });

  it("derives diet tags", () => {
    const tags = deriveTags(
      [{ grams: 200, category: "vegetables", name: "Tomato", allergens: [] }],
      { kcal: 100, protein: 3, fat: 1, carbs: 20 },
      10,
    );
    expect(tags).toEqual(expect.arrayContaining(["vegetarian", "vegan", "gluten_free", "dairy_free", "quick"]));
  });
});
