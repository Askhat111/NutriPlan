import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { kk } from "../i18n/kk";
import { ru } from "../i18n/ru";
import { estimateCost, fmtMoney, shoppingItemGrams } from "./cost";
import { fmtAmount, fmtDate, isRuLike, localName } from "./format";

describe("translations", () => {
  it("have the same keys in every language", () => {
    const keys = Object.keys(en).sort();
    expect(Object.keys(ru).sort()).toEqual(keys);
    expect(Object.keys(kk).sort()).toEqual(keys);
  });

  it("keep placeholders intact", () => {
    const placeholders = (s: string) => (s.match(/\{[a-zA-Z]+\}/g) ?? []).sort().join(",");
    for (const [k, v] of Object.entries(en)) {
      expect(placeholders(ru[k as keyof typeof ru]), k).toBe(placeholders(v));
      expect(placeholders(kk[k as keyof typeof kk]), k).toBe(placeholders(v));
    }
  });

  it("have no empty values", () => {
    for (const dict of [en, ru, kk]) for (const v of Object.values(dict)) expect(v.trim().length).toBeGreaterThan(0);
  });
});

describe("localized formatting", () => {
  it("translates units", () => {
    expect(fmtAmount(2, "PCS", "metric", "ru")).toBe("2 шт");
    expect(fmtAmount(2, "PCS", "metric", "kk")).toBe("2 дана");
    expect(fmtAmount(1500, "G", "metric", "kk")).toBe("1.5 кг");
    expect(fmtAmount(250, "ML", "metric", "ru")).toBe("250 мл");
    expect(fmtAmount(250, "ML")).toBe("250 ml");
  });

  it("formats Kazakh dates without relying on browser locale data", () => {
    expect(fmtDate("2026-12-23", "kk", { weekday: "long", day: "numeric", month: "long" })).toBe("сәрсенбі, 23 желтоқсан");
    expect(fmtDate("2026-12-23", "kk", { weekday: "short" })).toBe("ср");
    expect(fmtDate("2026-12-23", "kk", { day: "numeric" })).toBe("23");
    expect(fmtDate("2026-12-23", "kk", { day: "numeric", month: "short", year: "numeric" })).toBe("23 жел 2026");
  });

  it("uses Russian names for Kazakh", () => {
    expect(isRuLike("kk")).toBe(true);
    expect(isRuLike("en")).toBe(false);
    expect(localName({ name: "Rice", nameRu: "Рис" }, "kk")).toBe("Рис");
  });
});

describe("cost estimate", () => {
  it("scales with grams and category price", () => {
    expect(estimateCost([{ category: "meat", grams: 500 }])).toBe(1900);
    expect(estimateCost([{ category: "unknown", grams: 1000 }])).toBe(1800);
    expect(estimateCost([])).toBe(0);
  });

  it("assumes a piece weight for counted items", () => {
    expect(shoppingItemGrams({ amount: 2, unit: "PCS" })).toBe(120);
    expect(shoppingItemGrams({ amount: 300, unit: "G" })).toBe(300);
  });

  it("formats as approximate tenge", () => {
    expect(fmtMoney(1904, "en")).toBe("≈ 1,900 ₸");
  });
});
