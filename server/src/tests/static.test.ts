import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";

const dir = mkdtempSync(join(tmpdir(), "np-dist-"));
writeFileSync(join(dir, "index.html"), "<!doctype html><title>NutriPlan</title>");

describe("serving the built client", () => {
  const app = createApp(dir);

  it("returns the app for client routes", async () => {
    const res = await request(app).get("/app/plan");
    expect(res.status).toBe(200);
    expect(res.text).toContain("<title>NutriPlan</title>");
  });

  it("keeps unknown API routes as json 404", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("not_found");
  });
});
