import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("np_lang")) localStorage.setItem("np_lang", "en");
  });
});

const saveProfileAndGeneratePlan = async (page: Page) => {
  await expect(page).toHaveURL(/\/app\/profile/);
  await page.locator('main button[type="submit"]').click();
  await expect(page.getByText("Saved").first()).toBeVisible();
  await page.goto("/app/plan");
  await page.getByRole("button", { name: "Generate plan" }).click();
  await expect(page.getByRole("tab").first()).toBeVisible();
};

test("guest builds a plan and exports it to a calendar", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try as a guest" }).click();
  await saveProfileAndGeneratePlan(page);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Add to calendar" }).click();
  expect((await download).suggestedFilename()).toMatch(/^nutriplan-\d{4}-\d{2}-\d{2}\.ics$/);
});

test("guest water intake survives a reload and can be undone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try as a guest" }).click();
  await expect(page).toHaveURL(/\/app\/profile/);
  await page.locator('main button[type="submit"]').click();
  await expect(page.getByText("Saved").first()).toBeVisible();
  await page.goto("/app");
  await page.getByRole("button", { name: "+ Bottle" }).click();
  await expect(page.getByText(/^500 ml of /)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^500 ml of /)).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText(/^0 ml of /)).toBeVisible();
});

test("recipe steps are translated and offer a timer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try as a guest" }).click();
  await page.goto("/app/recipes");
  await page.getByRole("button", { name: "ru", exact: true }).click();
  await page.getByPlaceholder(/ингредиент/i).fill("Овсянка с бананом");
  await page.getByRole("link", { name: /Овсянка с бананом/ }).first().click();
  await expect(page.getByText("Варите овсянку в молоке со щепоткой соли 5 минут")).toBeVisible();
  await page.getByRole("button", { name: /Начать готовить/ }).click();
  await page.getByRole("button", { name: /Таймер на 5 мин/ }).click();
  await expect(page.getByRole("timer")).toHaveText(/^[45]:\d\d$/);
});

test("a new account keeps its plan after a reload", async ({ page }) => {
  const password = randomBytes(18).toString("base64url");
  await page.goto("/register");
  await page.locator("#email").fill(`e2e-${Date.now()}@example.test`);
  await page.locator("#password").fill(password);
  await page.locator("#confirm").fill(password);
  await page.getByRole("button", { name: "Sign up" }).click();
  await saveProfileAndGeneratePlan(page);

  await page.reload();
  await expect(page.getByRole("tab").first()).toBeVisible();

  const login = await page.request.post("/api/auth/refresh");
  const { accessToken } = await login.json();
  const removed = await page.request.delete("/api/settings/account", { headers: { authorization: `Bearer ${accessToken}` }, data: { password } });
  expect(removed.status()).toBe(204);
});
