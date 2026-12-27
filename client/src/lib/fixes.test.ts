import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { translate, mealsLabel } from "../i18n";
import { todayIso } from "./format";
import { popStep, pushStep } from "./water";

describe("local date", () => {
  beforeAll(() => {
    vi.stubEnv("TZ", "Asia/Almaty");
    vi.useFakeTimers();
  });
  afterAll(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("uses the calendar day of the user, not UTC", () => {
    vi.setSystemTime(new Date("2026-12-27T19:30:00Z"));
    expect(todayIso()).toBe("2026-12-28");
  });
});

describe("water undo", () => {
  it("reverts the last added amount", () => {
    const steps = pushStep(pushStep([], 250), 500);
    expect(popStep(steps, 750)).toEqual({ delta: -500, steps: [250] });
  });

  it("falls back to one glass without history", () => {
    expect(popStep([], 750)).toEqual({ delta: -250, steps: [] });
  });
});

describe("meals per day label", () => {
  it("declines in Russian", () => {
    expect([1, 3, 5].map((n) => mealsLabel("ru", n))).toEqual(["приём/день", "приёма/день", "приёмов/день"]);
  });

  it("handles one meal in English", () => {
    expect(mealsLabel("en", 1)).toBe("meal/day");
    expect(mealsLabel("en", 3)).toBe(translate("en", "plan.mealsShort"));
  });
});
