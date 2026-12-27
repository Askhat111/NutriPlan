import { describe, expect, it } from "vitest";
import { fmtClock, stepMinutes } from "./timer";

describe("step timers", () => {
  it("reads minutes in three languages", () => {
    expect(stepMinutes("Simmer oats for 5 minutes")).toBe(5);
    expect(stepMinutes("Варите 15 минут на слабом огне")).toBe(15);
    expect(stepMinutes("Әлсіз отта 20 минут пісіріңіз")).toBe(20);
    expect(stepMinutes("Жарьте по 2 мин с каждой стороны")).toBe(2);
  });

  it("takes the lower bound of a range and converts hours", () => {
    expect(stepMinutes("Bake for 10-12 minutes")).toBe(10);
    expect(stepMinutes("Тушите 1 час")).toBe(60);
  });

  it("returns null without a duration", () => {
    expect(stepMinutes("Bake at 180°C until golden")).toBeNull();
    expect(stepMinutes("Нарежьте 2 банана")).toBeNull();
  });

  it("formats the countdown", () => {
    expect(fmtClock(65)).toBe("1:05");
    expect(fmtClock(0)).toBe("0:00");
  });
});
