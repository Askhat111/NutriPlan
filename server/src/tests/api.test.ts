import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { signAccess } from "../lib/jwt.js";

const app = createApp();

describe("api basics", () => {
  it("responds to health checks and sets security headers", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("returns 404 json for unknown routes", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("not_found");
  });

  it("validates registration input before touching the database", async () => {
    const res = await request(app).post("/api/auth/register").send({ email: "bad", password: "1" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("validation_error");
    expect(res.body.error.issues.length).toBeGreaterThan(0);
  });

  it("protects private routes", async () => {
    for (const path of ["/api/pantry", "/api/plans/current", "/api/shopping", "/api/progress", "/api/profile", "/api/water"]) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(401);
    }
  });

  it("rejects invalid tokens", async () => {
    const res = await request(app).get("/api/pantry").set("authorization", "Bearer not-a-token");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("token_expired");
  });

  it("validates profile payloads for authenticated users", async () => {
    const res = await request(app).put("/api/profile").set("authorization", `Bearer ${signAccess("user-1")}`).send({ age: 3 });
    expect(res.status).toBe(400);
  });

  it("computes targets for guests without authentication", async () => {
    const res = await request(app)
      .post("/api/engine/targets")
      .send({ sex: "MALE", age: 30, heightCm: 180, weightKg: 80, activity: "MODERATE", goal: "MAINTENANCE" });
    expect(res.status).toBe(200);
    expect(res.body.targets.bmr).toBe(1780);
  });

  it("rejects malformed json", async () => {
    const res = await request(app).post("/api/auth/login").set("content-type", "application/json").send("{oops");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("bad_json");
  });

  it("does not require a refresh cookie to fail gracefully", async () => {
    const res = await request(app).post("/api/auth/refresh");
    expect(res.status).toBe(401);
  });
});
