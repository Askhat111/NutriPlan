import { describe, expect, it } from "vitest";
import { computeAdherence } from "../services/progress.js";

describe("computeAdherence", () => {
  it("computes overall adherence for past days only", () => {
    const r = computeAdherence(
      [
        { date: "2026-01-01", total: 4, eaten: 4 },
        { date: "2026-01-02", total: 4, eaten: 2 },
        { date: "2026-01-09", total: 4, eaten: 0 },
      ],
      "2026-01-05",
    );
    expect(r.overallPercent).toBe(75);
  });

  it("counts a streak of consecutive adhered days ending today", () => {
    const days = ["2026-01-03", "2026-01-04", "2026-01-05"].map((date) => ({ date, total: 4, eaten: 3 }));
    expect(computeAdherence(days, "2026-01-05").streak).toBe(3);
  });

  it("keeps the streak alive when today has not been eaten yet", () => {
    const stats = [
      { date: "2026-01-03", total: 4, eaten: 4 },
      { date: "2026-01-04", total: 4, eaten: 4 },
      { date: "2026-01-05", total: 4, eaten: 0 },
    ];
    expect(computeAdherence(stats, "2026-01-05").streak).toBe(2);
  });

  it("breaks the streak on a missed day", () => {
    const stats = [
      { date: "2026-01-02", total: 4, eaten: 4 },
      { date: "2026-01-03", total: 4, eaten: 0 },
      { date: "2026-01-04", total: 4, eaten: 4 },
      { date: "2026-01-05", total: 4, eaten: 4 },
    ];
    expect(computeAdherence(stats, "2026-01-05").streak).toBe(2);
  });

  it("returns zeros for empty history", () => {
    expect(computeAdherence([], "2026-01-05")).toEqual({ overallPercent: 0, streak: 0, daily: [] });
  });
});
