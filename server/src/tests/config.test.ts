import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("dotenv/config", () => ({}));

describe("config secrets", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("refuses to start outside tests without real secrets", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("JWT_ACCESS_SECRET", undefined);
    vi.stubEnv("JWT_REFRESH_SECRET", undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const exit = vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("exit");
    }) as never);
    await expect(import("../config.js")).rejects.toThrow("exit");
    expect(exit).toHaveBeenCalledWith(1);
  });
});
