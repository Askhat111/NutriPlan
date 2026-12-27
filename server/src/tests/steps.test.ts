import { describe, expect, it } from "vitest";
import { recipeRows } from "../../prisma/data/recipes.js";
import { stepRows } from "../../prisma/data/steps.js";

const numbers = (s: string) => (s.match(/\d+/g) ?? []).sort().join(",");

describe("recipe step translations", () => {
  const byTitle = new Map(stepRows.map((r) => [r[0], r]));

  it("covers every seeded recipe", () => {
    expect(recipeRows.filter((r) => !byTitle.has(r[0])).map((r) => r[0])).toEqual([]);
    expect(stepRows).toHaveLength(recipeRows.length);
  });

  it("keeps the number of steps and every time and temperature", () => {
    for (const row of recipeRows) {
      const en = row[7].split("|");
      for (const text of byTitle.get(row[0])!.slice(1)) {
        const steps = text!.split("|");
        expect(steps.map(numbers), row[0]).toEqual(en.map(numbers));
      }
    }
  });
});
