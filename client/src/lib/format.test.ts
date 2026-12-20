import { describe, expect, it } from "vitest";
import { addDaysIso, cmToIn, fmtAmount, fmtHeight, fmtWeight, kgToLb, localName, lbToKg, pct } from "./format";

describe("format helpers", () => {
  it("converts kg and lb both ways", () => {
    expect(Math.round(kgToLb(80))).toBe(176);
    expect(lbToKg(kgToLb(70))).toBeCloseTo(70, 5);
  });

  it("formats weight and height by unit system", () => {
    expect(fmtWeight(80, "metric")).toBe("80 kg");
    expect(fmtWeight(80, "imperial")).toBe("176.4 lb");
    expect(fmtHeight(180, "metric")).toBe("180 cm");
    expect(fmtHeight(180, "imperial")).toBe("5'11\"");
    expect(Math.round(cmToIn(2.54 * 10))).toBe(10);
  });

  it("formats food amounts", () => {
    expect(fmtAmount(250, "G")).toBe("250 g");
    expect(fmtAmount(1500, "G")).toBe("1.5 kg");
    expect(fmtAmount(2, "PCS")).toBe("2 pcs");
    expect(fmtAmount(500, "ML")).toBe("500 ml");
    expect(fmtAmount(100, "G", "imperial")).toBe("3.5 oz");
  });

  it("picks localized names", () => {
    expect(localName({ name: "Rice", nameRu: "Рис" }, "ru")).toBe("Рис");
    expect(localName({ name: "Rice", nameRu: "Рис" }, "en")).toBe("Rice");
    expect(localName({ title: "Soup", titleRu: null }, "ru")).toBe("Soup");
  });

  it("does date arithmetic in UTC", () => {
    expect(addDaysIso("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDaysIso("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("computes percentages safely", () => {
    expect(pct(50, 200)).toBe(25);
    expect(pct(10, 0)).toBe(0);
  });
});
