import { afterEach, describe, expect, it, vi } from "vitest";
import { today, withClientDate } from "../services/context.js";

const resolve = (header: string | undefined): string => {
  let result = "";
  withClientDate({ get: () => header } as never, {} as never, () => {
    result = today();
  });
  return result;
};

describe("client date", () => {
  afterEach(() => vi.useRealTimers());

  it("prefers a plausible date sent by the client", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-27T19:30:00Z"));
    expect(resolve("2026-12-28")).toBe("2026-12-28");
  });

  it("ignores missing, malformed or far-off values", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-27T19:30:00Z"));
    for (const value of [undefined, "tomorrow", "2027-03-01"]) expect(resolve(value)).toBe("2026-12-27");
  });
});
