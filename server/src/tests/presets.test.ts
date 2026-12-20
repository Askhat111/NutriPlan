import { describe, expect, it } from "vitest";
import { productRows } from "../../prisma/data/products.js";
import { defaultUnit, fromGrams } from "../lib/units.js";
import { PRESETS } from "../services/presets.js";

describe("pantry presets", () => {
  const byName = new Map(productRows.map((p) => [p[0], p]));

  it("only references catalogue products", () => {
    for (const preset of PRESETS) for (const item of preset.items) expect(byName.has(item.name), item.name).toBe(true);
  });

  it("converts gram quantities into a sensible amount of the default unit", () => {
    for (const preset of PRESETS) {
      for (const item of preset.items) {
        const row = byName.get(item.name)!;
        const product = { category: row[3], gramsPerPiece: row[9] };
        const unit = defaultUnit(product);
        const amount = fromGrams(item.quantity, unit, product.gramsPerPiece);
        if (unit === "PCS") expect(amount, `${item.name} ${amount} pcs`).toBeLessThanOrEqual(60);
        expect(amount).toBeGreaterThan(0);
      }
    }
  });
});
